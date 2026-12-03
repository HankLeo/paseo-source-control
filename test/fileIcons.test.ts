import assert from "node:assert/strict";
import { test } from "node:test";
import { desaturateHexColor, fileIconSvg, folderIconSvg, folderOpenIconSvg } from "../client/fileIcons.ts";
import { FOLDER_ICONS, SVG_ICONS } from "../client/fileIconTable.ts";

const HEX = /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})(?![0-9a-fA-F])/g;

/** The module's own adjustment, so a test can ask "which icon" without pinning how colours are toned. */
function tone(raw: string) {
  const colors = raw.replace(HEX, (hex) => desaturateHexColor(hex, 0.65));
  return colors.replace(/<svg\b([^>]*)>/, (_match, attrs: string) => `<svg width="16" height="16"${attrs.replace(/\s(?:width|height)="[^"]*"/g, "")}>`);
}

/** Which vendor document a path's icon came from. */
function source(path: string) {
  return Object.entries(SVG_ICONS).find(([, svg]) => fileIconSvg(path) === tone(svg))?.[0];
}

const channels = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));

test("an extension picks its icon, as Paseo's own Changes panel picks it", () => {
  assert.equal(source("src/index.ts"), "typescript");
  assert.equal(source("src/App.tsx"), "react_ts");
  assert.equal(source("app.py"), "python");
  assert.equal(source("schema.sql"), "database");
  assert.equal(source("README.md"), "markdown");
  assert.equal(source("night_alert.yml"), "yaml");
  assert.equal(source("deploy.sh"), "console");
  assert.equal(source("Logo.SVG"), "svg");
  assert.equal(source("package-lock.json"), "json");
});

test("the extension is what follows the last dot of the last path segment", () => {
  assert.equal(source("docs/SPEC.MD"), "markdown");
  assert.equal(source("a.b/notes"), "_default"); // the dot is in a folder's name
  assert.equal(source("night_alert_align.md.ts"), "typescript");
  assert.equal(source("services/catx-duty-eval/dist/index.ts"), "typescript");
});

test("a file with no extension, or one Paseo's table does not know, gets the default file icon", () => {
  for (const name of ["Dockerfile", "LICENSE", ".env", ".gitignore", "src/components/Button", "notes.", "image.heic", "build.mjs"]) assert.equal(source(name), "_default", name);
});

test("folder icons come from the vendor's folder documents", () => {
  assert.equal(folderIconSvg(), tone(FOLDER_ICONS.closed));
  assert.equal(folderOpenIconSvg(), tone(FOLDER_ICONS.open));
  assert.notEqual(folderIconSvg(), folderOpenIconSvg());
});

test("every icon is drawn at 16 by 16, whatever its document says", () => {
  for (const svg of [fileIconSvg("a.ts"), fileIconSvg("Dockerfile"), folderIconSvg(), folderOpenIconSvg()]) {
    assert.match(svg, /^<svg width="16" height="16"[^>]*viewBox="/);
    assert.equal((svg.match(/<svg/g) ?? []).length, 1);
    assert.equal((svg.match(/<\/svg>/g) ?? []).length, 1);
  }
});

test("a colour is pulled toward grey at its own lightness, and stays a hex colour", () => {
  const toned = desaturateHexColor("#0288d1", 0.65); // material-icon-theme's TypeScript blue
  assert.match(toned, /^#[0-9a-f]{6}$/);
  const [r, g, b] = channels(toned);
  assert.ok(b > r && b > g, "still a blue");
  // Less chroma: the spread between the channels narrows.
  const [R, G, B] = channels("#0288d1");
  assert.ok(Math.max(r, g, b) - Math.min(r, g, b) < Math.max(R, G, B) - Math.min(G, R, B));
});

test("the amount is the fraction of chroma kept", () => {
  assert.equal(desaturateHexColor("#0288d1", 1), "#0288d1");
  const grey = desaturateHexColor("#0288d1", 0);
  assert.equal(grey.slice(1, 3), grey.slice(3, 5));
  assert.equal(grey.slice(3, 5), grey.slice(5, 7));
  // Half-way has less chroma than the original and more than grey.
  const spread = (hex: string) => {
    const [r, g, b] = channels(hex);
    return Math.max(r, g, b) - Math.min(r, g, b);
  };
  assert.ok(spread(desaturateHexColor("#0288d1", 0.5)) < spread("#0288d1"));
  assert.ok(spread(desaturateHexColor("#0288d1", 0.5)) > 0);
});

test("toning holds perceived lightness: OKLab L is kept, so each step is toward grey on the same level", () => {
  // OKLab's L is the lightness the conversion holds fixed; it should come back to the very number, for any colour.
  const L = (hex: string) => {
    const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const [r, g, b] = channels(hex).map((v) => lin(v / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  };
  for (const hex of ["#0288d1", "#ffca28", "#f44336", "#42a5f5", "#90a4ae", "#eceff1"]) {
    assert.ok(Math.abs(L(desaturateHexColor(hex, 0.65)) - L(hex)) < 0.004, hex);
  }
  // Björn Ottosson's published reference: sRGB (0.5, 0.5, 0.5) is L 0.518 in OKLab. A grey has nothing to tone.
  assert.equal(desaturateHexColor("#808080", 0.65), "#808080");
});

test("what is not a #rgb or #rrggbb colour comes back untouched", () => {
  for (const notOurs of ["currentColor", "none", "#ff000080", "#12345", "#gggggg", ""]) assert.equal(desaturateHexColor(notOurs, 0.65), notOurs);
});

test("a short hex colour is expanded", () => {
  assert.equal(desaturateHexColor("#f00", 1), "#ff0000");
  assert.match(desaturateHexColor("#f00", 0.5), /^#[0-9a-f]{6}$/);
});

test("toning touches the colours and the root tag's size, and nothing else", () => {
  const raw = SVG_ICONS.typescript;
  const svg = fileIconSvg("a.ts");
  const rest = (doc: string) => doc.replace(HEX, "").replace(/<svg[^>]*>/, "<svg>");
  assert.equal(rest(svg), rest(raw)); // every path is as it was
  assert.notEqual(svg, raw); // and yet the document changed
  assert.equal((raw.match(HEX) ?? []).length, (svg.match(HEX) ?? []).length);
  // Each colour is toned: none survives verbatim, and none is the source's any more.
  assert.equal(raw.match(HEX)?.[0], "#0288d1");
  assert.notEqual(svg.match(HEX)?.[0], "#0288d1");
  // Only the root tag's size differs otherwise.
  assert.match(svg, /^<svg width="16" height="16" xmlns="http:\/\/www\.w3\.org\/2000\/svg" xml:space="preserve" viewBox="0 0 16 16">/);
});

test("a file's icon is the same string each time", () => {
  assert.equal(fileIconSvg("a.ts"), fileIconSvg("a.ts"));
  assert.equal(fileIconSvg("a.ts"), fileIconSvg("elsewhere/b.ts"));
  assert.notEqual(fileIconSvg("a.ts"), fileIconSvg("a.py"));
});

test("every icon in the table comes out a document with its colours toned", () => {
  for (const [name, raw] of Object.entries(SVG_ICONS)) {
    const svg = tone(raw);
    assert.match(svg, /^<svg width="16" height="16"/, name);
    assert.equal((svg.match(/<svg/g) ?? []).length, 1, name);
    assert.equal(svg.endsWith("</svg>"), true, name);
    assert.equal((svg.match(/<\/svg>/g) ?? []).length, 1, name);
    assert.equal(raw.startsWith("<svg"), true, name);
  }
  for (const svg of Object.values(SVG_ICONS).map(tone).concat([tone(FOLDER_ICONS.closed), tone(FOLDER_ICONS.open)])) {
    for (const hex of svg.match(HEX) ?? []) {
      assert.equal(desaturateHexColor(hex, 1), hex, "a toned colour is still a whole hex colour");
    }
  }
});
