import { test } from "node:test";
import assert from "node:assert/strict";
import { languageForPath, syntaxPalette, syntaxPieces, syntaxStates, tokenizeLine } from "../client/syntax.ts";
import { diffSettings, parseAppearance, splitDiff } from "../shared/settings.ts";

test("language from path", () => {
  assert.equal(languageForPath("a/b/c.tsx"), "typescript");
  assert.equal(languageForPath("Dockerfile"), "shell");
  assert.equal(languageForPath(".env.local"), "shell");
  assert.equal(languageForPath("x.unknown"), "plain");
});

test("keywords, strings, comments and numbers are told apart", () => {
  const { tokens, state } = tokenizeLine('const x = "a\\"b" + 12 // hi', "typescript");
  assert.equal(state.block, undefined);
  assert.equal(state.quote, undefined);
  const kinds = Object.fromEntries(tokens.filter((t) => t.kind !== "plain").map((t) => [t.text.trim(), t.kind]));
  assert.equal(kinds["const"], "keyword");
  assert.equal(kinds['"a\\"b"'], "string");
  assert.equal(kinds["12"], "number");
  assert.equal(kinds["// hi"], "comment");
});

test("each side keeps full-file block comment and multiline string state", () => {
  const lines = ["/* start", "const hidden = 1", "still inside */", 'const value = "done"'];
  const states = syntaxStates(lines, "typescript");
  assert.equal(states[1].block, "*/");
  assert.equal(states[2].block, "*/");
  assert.equal(states[3].block, undefined);
  assert.equal(syntaxPieces(lines[1], [], "typescript", states[1])[0].kind, "comment");
  assert.equal(syntaxPieces(lines[3], [], "typescript", states[3]).find((piece) => piece.kind === "keyword")?.from, 0);
  const python = syntaxStates(['"""open', "close"], "python");
  assert.equal(python[1].quote, '"""');
});

test("syntax and diff marks intersect without changing any source offsets", () => {
  const text = 'const name = "paseo";';
  const pieces = syntaxPieces(text, [[6, 10], [13, 20]], "typescript");
  assert.equal(pieces.map((piece) => text.slice(piece.from, piece.to)).join(""), text);
  assert.deepEqual(pieces.filter((piece) => piece.marked).map((piece) => text.slice(piece.from, piece.to)), ["name", '"paseo"']);
  assert.equal(pieces[0].kind, "keyword");
  assert.equal(pieces.at(-1)?.kind, "plain");
  assert.deepEqual(pieces.at(-1), { from: 20, to: 21, kind: "plain", marked: false });
  assert.deepEqual(syntaxPieces("", [], "typescript"), []);
  assert.deepEqual(syntaxPieces("value", [[0, 5]], "plain"), [{ from: 0, to: 5, kind: "plain", marked: true }]);
});

test("highlighting can be disabled and palettes cover every token", () => {
  assert.deepEqual(syntaxPieces("const value", [], "typescript", {}, false), [{ from: 0, to: 11, kind: "plain", marked: false }]);
  const palette = syntaxPalette("#17171a");
  for (const kind of ["plain", "keyword", "string", "comment", "number", "type", "function", "property", "operator", "tag"] as const) assert.match(palette[kind], /^#/);
});

test("diff preferences preserve existing fields and respond to width", () => {
  assert.equal(splitDiff(1200, "auto"), true);
  assert.equal(splitDiff(700, "auto"), false);
  assert.equal(splitDiff(700, "always"), true);
  assert.equal(splitDiff(1200, "never"), false);
  const parsed = parseAppearance("Menlo", "14");
  assert.equal(parsed.success, true);
  if (parsed.success) assert.equal(diffSettings.schema.parse({ ...parsed.data, wrap: false }).wrap, false);
  assert.equal(diffSettings.schema.parse({}).syntaxHighlight, true);
});
