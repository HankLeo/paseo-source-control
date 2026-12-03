// Lightweight, cross-platform lexical syntax colouring for Source Control.
//
// This module is an independent implementation for this plugin. It uses a bounded, non-semantic
// scanner with two persistent states (block comment and multiline string). Tokens retain source
// offsets so the wrapper and VS Code's intra-line diff ranges can split them without shifting text.
// No parser, language server, browser dependency or network service is involved.

import { useMemo } from "react";

export type TokenKind = "plain" | "keyword" | "string" | "comment" | "number" | "type" | "function" | "property" | "operator" | "tag";
export interface SyntaxToken { text: string; kind: TokenKind }
export interface SyntaxState { block?: string; quote?: string }
export type Language =
  | "javascript" | "typescript" | "python" | "rust" | "go" | "java" | "c" | "ruby"
  | "shell" | "json" | "yaml" | "html" | "css" | "sql" | "markdown" | "plain";

const extensions: Record<string, Language> = {
  js: "javascript", jsx: "javascript", mjs: "javascript", cjs: "javascript",
  ts: "typescript", tsx: "typescript", mts: "typescript", cts: "typescript",
  py: "python", pyi: "python", rs: "rust", go: "go",
  java: "java", kt: "java", kts: "java", cs: "java", swift: "java",
  c: "c", h: "c", cc: "c", cpp: "c", cxx: "c", hpp: "c", hh: "c",
  rb: "ruby", erb: "ruby",
  sh: "shell", bash: "shell", zsh: "shell", fish: "shell", ps1: "shell",
  json: "json", jsonc: "json", json5: "json", yaml: "yaml", yml: "yaml", toml: "yaml",
  html: "html", htm: "html", xml: "html", xhtml: "html", svg: "html", vue: "html", svelte: "html",
  css: "css", scss: "css", sass: "css", less: "css", sql: "sql",
  md: "markdown", markdown: "markdown", mdx: "markdown",
};

export function languageForPath(path: string): Language {
  const name = path.split("/").at(-1)?.toLowerCase() ?? "";
  if (name === "dockerfile" || name === "makefile" || name.startsWith(".env")) return "shell";
  return extensions[name.split(".").at(-1) ?? ""] ?? "plain";
}

const sharedWords = words(`if else for while do return break continue switch case default try catch finally throw new class extends static public private protected import export from as async await function const let var true false null undefined this super typeof instanceof void delete in of with yield interface type enum implements package struct impl fn pub mod use trait match move mut ref self Self where loop defer select map range chan func go fallthrough namespace using virtual override readonly abstract get set`);
const languageWords: Partial<Record<Language, Set<string>>> = {
  javascript: sharedWords,
  typescript: words(`${[...sharedWords].join(" ")} satisfies infer keyof is asserts unknown never any string number boolean object`),
  python: words(`def elif except lambda pass raise None True False and or not is print from global nonlocal assert del with async await yield class return for while if else in try except finally import as`),
  rust: words(`fn let mut const static struct enum trait impl pub use mod crate super self Self where match loop while for in if else return move ref as async await dyn type unsafe extern`),
  go: words(`package import func go defer chan select range map struct interface type var const return for range if else switch case default fallthrough break continue nil true false`),
  java: words(`class interface enum record extends implements package import public private protected static final abstract void new return if else for while do switch case default try catch finally throw throws this super instanceof var true false null`),
  c: words(`if else for while do return break continue switch case default struct union enum typedef static extern const void int char float double long short signed unsigned sizeof class public private protected template typename namespace using new delete this virtual override`),
  ruby: words(`def end unless elsif then begin rescue ensure require include module attr_reader attr_accessor nil puts until class return if else do yield true false self`),
  shell: words(`if then elif else fi for while until do done case esac function in echo set unset source local export exit read test cd printf return break continue`),
  sql: words(`select from where join left right inner outer on insert into update delete create table drop alter values group by having order asc desc limit offset union all distinct as and or not null primary key foreign references index exists set case when then else end begin commit rollback`),
  css: words(`important inherit initial unset auto none block flex grid relative absolute fixed sticky inline display media supports keyframes from to`),
};
const blockComments = new Set<Language>(["javascript", "typescript", "rust", "go", "java", "c", "css", "json"]);
const slashComments = new Set<Language>(["javascript", "typescript", "rust", "go", "java", "c", "json"]);
const hashComments = new Set<Language>(["python", "shell", "ruby", "yaml"]);
const MAX_PIECES = 1024;

function words(source: string) { return new Set(source.trim().split(/\s+/)); }
function keyword(language: Language, word: string) {
  return languageWords[language]?.has(language === "sql" ? word.toLowerCase() : word) ?? false;
}

/** Scan one physical line. With collect=false, only its persistent end-state is computed. */
export function tokenizeLine(content: string, language: Language, initial: SyntaxState = {}, collect = true): { tokens: SyntaxToken[]; state: SyntaxState } {
  const state: SyntaxState = { ...initial };
  if (language === "plain") return { tokens: collect ? [{ text: content, kind: "plain" }] : [], state };
  const tokens: SyntaxToken[] = [];
  let cursor = 0;
  let count = 0;
  const emit = (end: number, kind: TokenKind) => {
    if (collect && end > cursor) {
      const text = content.slice(cursor, end);
      const previous = tokens.at(-1);
      if (previous?.kind === kind) previous.text += text;
      else tokens.push({ text, kind });
    }
    cursor = end;
  };

  while (cursor < content.length && count++ < MAX_PIECES) {
    const rest = content.slice(cursor);
    if (state.block) {
      const closing = content.indexOf(state.block, cursor);
      emit(closing < 0 ? content.length : closing + state.block.length, "comment");
      if (closing >= 0) delete state.block;
      continue;
    }
    if (state.quote) {
      let end = cursor;
      while (end < content.length) {
        if (content[end] === "\\") { end += 2; continue; }
        if (content.startsWith(state.quote, end)) { end += state.quote.length; delete state.quote; break; }
        end++;
      }
      emit(Math.min(end, content.length), "string");
      continue;
    }
    if (blockComments.has(language) && rest.startsWith("/*")) {
      state.block = "*/";
      emit(cursor + 2, "comment");
      continue;
    }
    if (language === "html" && rest.startsWith("<!--")) {
      state.block = "-->";
      emit(cursor + 4, "comment");
      continue;
    }
    if ((slashComments.has(language) && rest.startsWith("//")) || (hashComments.has(language) && rest.startsWith("#")) || (language === "sql" && rest.startsWith("--"))) {
      emit(content.length, "comment");
      continue;
    }
    if (language === "markdown") {
      const match = /^(?:#{1,6}\s.*|>.*|```.*|~~~.*|\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|!?\[[^\]]*\]\([^)]*\))/.exec(rest);
      if (match) { emit(cursor + match[0].length, rest.startsWith("#") ? "keyword" : "string"); continue; }
    }
    const triple = language === "python" && (rest.startsWith('"""') || rest.startsWith("'''"));
    if (triple || /^["'`]/.test(rest)) {
      const quote = triple ? rest.slice(0, 3) : rest[0];
      let end = cursor + quote.length;
      let closed = false;
      while (end < content.length) {
        if (content[end] === "\\") { end += 2; continue; }
        if (content.startsWith(quote, end)) { end += quote.length; closed = true; break; }
        end++;
      }
      if (!closed && (triple || quote === "`")) state.quote = quote;
      const isKey = (language === "json" || language === "yaml") && /^\s*:/.test(content.slice(Math.min(end, content.length)));
      emit(Math.min(end, content.length), isKey ? "property" : "string");
      continue;
    }
    if (language === "html") {
      const tag = /^<\/?[\w.:-]+|^\/?\s*>/.exec(rest);
      if (tag) { emit(cursor + tag[0].length, "tag"); continue; }
    }
    const number = /^(?:0[xX][\da-fA-F_]+|0[bB][01_]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(rest);
    if (number) { emit(cursor + number[0].length, "number"); continue; }
    const identifier = /^[$@\p{L}_][\p{L}\p{N}_$-]*/u.exec(rest);
    if (identifier) {
      const word = identifier[0];
      const after = content.slice(cursor + word.length);
      const kind: TokenKind = keyword(language, word)
        ? "keyword"
        : /^\s*[:=]/.test(after) && ["json", "yaml", "css", "html"].includes(language)
          ? "property"
          : /^\s*\(/.test(after) ? "function" : /^[A-Z]/.test(word) ? "type" : "plain";
      emit(cursor + word.length, kind);
      continue;
    }
    const whitespace = /^\s+/.exec(rest);
    emit(cursor + (whitespace?.[0].length || 1), whitespace ? "plain" : /[=+*/!<>|&?:%-]/.test(rest[0]) ? "operator" : "plain");
  }
  if (cursor < content.length) emit(content.length, "plain");
  return { tokens, state };
}

/** One state per physical line, independently for the original and modified versions. */
export function syntaxStates(lines: string[], language: Language): SyntaxState[] {
  const states: SyntaxState[] = [];
  let state: SyntaxState = {};
  for (const line of lines) {
    states.push(state);
    state = tokenizeLine(line, language, state, false).state;
  }
  return states;
}

export interface SyntaxPiece { from: number; to: number; kind: TokenKind; marked: boolean }

/** Intersect lexical tokens and sorted half-open diff ranges. The pieces exactly cover the source. */
export function syntaxPieces(text: string, marks: readonly (readonly [number, number])[], language: Language, state?: SyntaxState, enabled = true): SyntaxPiece[] {
  const tokens = enabled && language !== "plain" ? tokenizeLine(text, language, state).tokens : [{ text, kind: "plain" as const }];
  const pieces: SyntaxPiece[] = [];
  let offset = 0;
  for (const token of tokens) {
    const end = offset + token.text.length;
    let from = offset;
    for (const [start, stop] of marks) {
      const left = Math.max(from, start);
      const right = Math.min(end, stop);
      if (left > from) append(pieces, { from, to: Math.min(left, end), kind: token.kind, marked: false });
      if (right > from && right > start) append(pieces, { from: Math.max(from, start), to: right, kind: token.kind, marked: true });
      from = Math.max(from, Math.min(end, stop));
      if (from >= end) break;
    }
    if (from < end) append(pieces, { from, to: end, kind: token.kind, marked: false });
    offset = end;
  }
  return pieces;
}

function append(pieces: SyntaxPiece[], next: SyntaxPiece) {
  if (next.to <= next.from) return;
  const previous = pieces.at(-1);
  if (previous?.to === next.from && previous.kind === next.kind && previous.marked === next.marked) previous.to = next.to;
  else pieces.push(next);
}

export function useSyntaxPieces(text: string, marks: readonly (readonly [number, number])[], language: Language, state: SyntaxState | undefined, enabled: boolean) {
  return useMemo(() => syntaxPieces(text, marks, language, state, enabled), [text, marks, language, state, enabled]);
}

/** Conventional Dark+ / Light+ token colours; the host theme supplies all other surfaces. */
export function syntaxPalette(background: string): Record<TokenKind, string> {
  return isLight(background)
    ? { plain: "#000000", keyword: "#af00db", string: "#a31515", comment: "#008000", number: "#098658", type: "#267f99", function: "#795e26", property: "#0451a5", operator: "#555555", tag: "#800000" }
    : { plain: "#d4d4d4", keyword: "#c586c0", string: "#ce9178", comment: "#6a9955", number: "#b5cea8", type: "#4ec9b0", function: "#dcdcaa", property: "#9cdcfe", operator: "#d4d4d4", tag: "#569cd6" };
}

function isLight(color: string) {
  const hex = color.replace("#", "");
  const full = hex.length === 3 ? [...hex].map((part) => part + part).join("") : hex;
  if (!/^[\da-f]{6}$/i.test(full)) return false;
  return Number.parseInt(full.slice(0, 2), 16) * 0.299 + Number.parseInt(full.slice(2, 4), 16) * 0.587 + Number.parseInt(full.slice(4, 6), 16) * 0.114 > 155;
}
