// Compares two versions of a file as VS Code's diff editor does: with its own algorithm, from the vscode-diff package
// (the same results as VS Code 1.142's on the files tried), and the editor's defaults. A file that is there on one side
// only is shown as itself, as VS Code opens it.
//
// Submodule entries (gitlink mode 160000) have no blob content in the parent repository: reading their path with
// `readFile` throws EISDIR and `git show <rev>:<path>` fails with `bad object`. Instead, we resolve the pointer
// commits (and dirty/summary metadata when available) on each side and render them as a structured diff.

import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { RpcInput, RpcOutput } from "@getpaseo/plugin";
import { DefaultLinesDiffComputer } from "vscode-diff";
import type { DiffSource, FileChange, diffRpc } from "../shared/git";
import { git } from "./git.ts"; // with its extension, so that the tests can load this module without a bundler

// diffEditor.ignoreTrimWhitespace, diffEditor.maxComputationTime and diffEditor.experimental.showMoves, as VS Code sets them.
const OPTIONS = { ignoreTrimWhitespace: true, maxComputationTimeMs: 5000, computeMoves: false };

/** Where one side of a file is read: a revision of it, "" being the index, or the working tree. */
type Side = { revision: string; path: string } | { worktree: string };

/** The two sides VS Code compares for a file; null where the file is not on that side. */
function sides(source: DiffSource, file: FileChange): [Side | null, Side | null] {
  const { path, status } = file;
  const before = file.from ?? path; // a rename's old path
  const at = (revision: string, where = path): Side => ({ revision, path: where });
  const between = (from: string, to: string): [Side | null, Side | null] =>
    status === "A" ? [null, at(to)] : status === "D" ? [at(from), null] : [at(from, before), at(to)];
  if (source.kind === "changes") {
    // An untracked file, and one in conflict with its markers, open as they are in the working tree.
    if (status === "?" || status === "U") return [null, { worktree: path }];
    return status === "D" ? [at(""), null] : [at("", before), { worktree: path }];
  }
  if (source.kind === "staged") return between("HEAD", "");
  if (source.kind === "commit") return between(`${source.hash}^`, source.hash); // a merge against its first parent
  return between(source.from, source.to);
}

interface GitlinkPointer {
  oid: string | null;
  dirty?: boolean;
}

/** Checks if a side points to a gitlink (mode 160000 submodule) and returns its commit SHA. */
async function gitlinkAt(cwd: string, side: Side): Promise<GitlinkPointer | null> {
  if ("worktree" in side) {
    const dir = join(cwd, side.worktree);
    if (!existsSync(join(dir, ".git"))) return null;
    try {
      const oid = (await git(dir, ["rev-parse", "--verify", "--quiet", "HEAD"], { accept: [1] })).trim() || null;
      const dirty = (await git(dir, ["status", "--porcelain=v1"])).trim().length > 0;
      return { oid, dirty };
    } catch {
      return { oid: null };
    }
  }
  if (side.revision === "") {
    // Index entry: `<mode> <oid> <stage>\t<path>\0`
    const out = await git(cwd, ["ls-files", "--stage", "-z", "--", side.path]);
    const entries = out.split("\0").filter(Boolean);
    const gitlink = entries.find((entry) => entry.startsWith("160000 "));
    if (!gitlink) return null;
    const oid = gitlink.split(" ")[1] ?? null;
    return { oid };
  }
  // Tree entry at a commit revision: `<mode> <type> <oid>\t<path>\0`
  const out = await git(cwd, ["ls-tree", "-z", side.revision, "--", side.path], { accept: [128] }).catch(() => "");
  const entry = out.split("\0").find(Boolean);
  if (!entry || !entry.startsWith("160000 ")) return null;
  const oid = entry.split(/\s+/)[2] ?? null;
  return { oid };
}

/** Reads commit subject/author/date from the initialized submodule repository if that object is available locally. */
async function submoduleCommitMeta(subDir: string, oid: string | null): Promise<{ subject: string; author: string; date: string } | null> {
  if (!oid || !existsSync(join(subDir, ".git"))) return null;
  try {
    const out = (await git(subDir, ["show", "-s", "--format=%s%x1f%an%x1f%ad", "--date=short", oid])).trim();
    if (!out) return null;
    const [subject = "", author = "", date = ""] = out.split("\x1f");
    return { subject, author, date };
  } catch {
    return null;
  }
}

/** Lists commits between two submodule SHAs (capped to keep large jumps bounded). */
async function submoduleCommitRange(subDir: string, fromOid: string, toOid: string): Promise<string[]> {
  if (!existsSync(join(subDir, ".git"))) return [];
  try {
    const forward = (await git(subDir, ["log", "--oneline", "--max-count=31", `${fromOid}..${toOid}`])).trim();
    if (forward) {
      const entries = forward.split("\n").filter(Boolean);
      const truncated = entries.length > 30;
      const shown = entries.slice(0, 30).map((line) => `  > ${line}`);
      if (truncated) shown.push("  > ... (more commits)");
      return ["", "Commits added in submodule:", ...shown];
    }
    const backward = (await git(subDir, ["log", "--oneline", "--max-count=31", `${toOid}..${fromOid}`])).trim();
    if (backward) {
      const entries = backward.split("\n").filter(Boolean);
      const truncated = entries.length > 30;
      const shown = entries.slice(0, 30).map((line) => `  < ${line}`);
      if (truncated) shown.push("  < ... (more commits)");
      return ["", "Commits rewound in submodule:", ...shown];
    }
    return [];
  } catch {
    return [];
  }
}

/** Renders a submodule pointer side into human-readable lines that diff cleanly line-by-line. */
async function formatGitlinkSide(cwd: string, path: string, pointer: GitlinkPointer, extraLines: string[] = [], fallbackPath?: string): Promise<string> {
  const sha = pointer.oid ?? "(unborn)";
  const lines = [`Subproject commit ${sha}${pointer.dirty ? "-dirty" : ""}`];
  const meta =
    (await submoduleCommitMeta(join(cwd, path), pointer.oid)) ??
    (fallbackPath && fallbackPath !== path ? await submoduleCommitMeta(join(cwd, fallbackPath), pointer.oid) : null);
  if (meta) {
    if (meta.subject) lines.push(`Subject: ${meta.subject}`);
    if (meta.author || meta.date) lines.push(`Author: ${[meta.author, meta.date].filter(Boolean).join(" · ")}`);
  }
  if (pointer.dirty) lines.push("Working tree: dirty (has uncommitted changes)");
  lines.push(...extraLines);
  return lines.join("\n");
}

/** Computes a gitlink (submodule pointer) diff if either side is a 160000 entry; returns null for regular files. */
async function gitlinkDiff(cwd: string, file: FileChange, from: Side | null, to: Side | null): Promise<[string | null, string | null] | null> {
  // First check revision/index side(s) — only entries recorded as mode 160000 in git are gitlinks.
  const fromRev = from && !("worktree" in from) ? await gitlinkAt(cwd, from) : null;
  const toRev = to && !("worktree" in to) ? await gitlinkAt(cwd, to) : null;
  const worktreeSide = to && "worktree" in to ? to : from && "worktree" in from ? from : null;

  // For regular untracked/working-tree files, never treat a nested dir unless the index/revision says it's a gitlink,
  // or the worktree path itself is an initialized git repository (e.g. conflicted/untracked submodule).
  const isGitlink = fromRev !== null || toRev !== null || (worktreeSide !== null && existsSync(join(cwd, worktreeSide.worktree, ".git")));
  if (!isGitlink) return null;

  const fromPointer = from ? ("worktree" in from ? await gitlinkAt(cwd, from) : fromRev) : null;
  const toPointer = to ? ("worktree" in to ? await gitlinkAt(cwd, to) : toRev) : null;

  if (fromPointer === null && toPointer === null) return null;
  const beforePath = file.from ?? file.path;
  // Also include the submodule commit log summary when both sides have commit SHAs and the submodule is initialized locally.
  let logLines: string[] = [];
  if (fromPointer?.oid && toPointer?.oid && fromPointer.oid !== toPointer.oid) {
    logLines = await submoduleCommitRange(join(cwd, file.path), fromPointer.oid, toPointer.oid);
  }
  const [original, modified] = await Promise.all([
    fromPointer ? formatGitlinkSide(cwd, beforePath, fromPointer, [], file.path) : null,
    toPointer ? formatGitlinkSide(cwd, file.path, toPointer, logLines) : null,
  ]);
  return [original, modified];
}

async function read(cwd: string, side: Side) {
  if ("worktree" in side) return readFile(join(cwd, side.worktree), "utf8");
  return git(cwd, ["show", `${side.revision}:${side.path}`]);
}

const binary = (text: string) => text.slice(0, 8000).includes("\0"); // git's own test
const lines = (text: string) => text.split(/\r\n|\r|\n/);

export async function diff({ cwd, source, file }: RpcInput<typeof diffRpc>): Promise<RpcOutput<typeof diffRpc>> {
  const [from, to] = sides(source, file);
  const submodule = await gitlinkDiff(cwd, file, from, to);
  const [original, modified] = submodule ?? (await Promise.all([from && read(cwd, from), to && read(cwd, to)]));
  if ([original, modified].some((text) => text !== null && binary(text))) return { kind: "binary" };
  if (original === null || modified === null) return { kind: "file", lines: lines(original ?? modified ?? "") };
  const [before, after] = [lines(original), lines(modified)];
  const result = new DefaultLinesDiffComputer().computeDiff(before, after, OPTIONS);
  const range = (r: { startLineNumber: number; startColumn: number; endLineNumber: number; endColumn: number }) =>
    [r.startLineNumber, r.startColumn, r.endLineNumber, r.endColumn] as [number, number, number, number];
  return {
    kind: "diff",
    original: before,
    modified: after,
    hitTimeout: result.hitTimeout,
    changes: result.changes.map((change) => ({
      original: [change.original.startLineNumber, change.original.endLineNumberExclusive],
      modified: [change.modified.startLineNumber, change.modified.endLineNumberExclusive],
      inner: (change.innerChanges ?? []).map((inner) => ({ original: range(inner.originalRange), modified: range(inner.modifiedRange) })),
    })),
  };
}
