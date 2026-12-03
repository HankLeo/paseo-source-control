// 按文件后缀给出彩色图标，与 Paseo 自带 Changes 面板的观感对齐。
//
// 图标来自 material-icon-theme（见 fileIconTable.ts）。厂商配色是为 VS Code 文件树调的：整行只有图标有颜色。这里图标与状态字母、
// 增删行数同行，一列全饱和的图标会成为面板里最吵的东西。于是把 SVG 里每个颜色在同等感知明度下拉向中性：色相保留（图标在
// 16px 下能传达的信息几乎只有色相），而不与行里的其它元素抢注意力。
//
// 只有一个旋钮 ICON_CHROMA。觉得图标太灰或太艳，改它；不要给单个图标加覆盖，否则又回到手调 53 个颜色。

import { FOLDER_ICONS, SVG_ICONS } from "./fileIconTable";

/** 保留原饱和度的比例：1 不变，0 灰。与 Paseo 自带 Changes 面板相同。 */
export const ICON_CHROMA = 0.65;

/** 扩展名（小写、不带点）→ 图标名。与 Paseo 自带 Changes 面板的表一致。 */
const EXTENSION_TO_ICON: Readonly<Record<string, string>> = {
  astro: "astro",
  bash: "console",
  c: "c",
  cfg: "settings",
  clj: "clojure",
  conf: "settings",
  cpp: "cpp",
  cs: "csharp",
  css: "css",
  dart: "dart",
  erl: "erlang",
  ex: "elixir",
  exs: "elixir",
  gif: "image",
  go: "go",
  gql: "graphql",
  gradle: "gradle",
  graphql: "graphql",
  groovy: "groovy",
  h: "h",
  hcl: "hcl",
  hpp: "hpp",
  hs: "haskell",
  html: "html",
  ico: "image",
  ini: "settings",
  java: "java",
  jpeg: "image",
  jpg: "image",
  js: "javascript",
  json: "json",
  jsx: "react",
  kt: "kotlin",
  less: "less",
  lock: "lock",
  lua: "lua",
  markdown: "markdown",
  md: "markdown",
  ml: "ocaml",
  nix: "nix",
  php: "php",
  png: "image",
  py: "python",
  r: "r",
  rb: "ruby",
  rs: "rust",
  scala: "scala",
  scss: "sass",
  sh: "console",
  sql: "database",
  svelte: "svelte",
  svg: "svg",
  swift: "swift",
  tf: "terraform",
  toml: "toml",
  ts: "typescript",
  tsx: "react_ts",
  txt: "document",
  vue: "vue",
  wasm: "webassembly",
  webp: "image",
  xml: "xml",
  yaml: "yaml",
  yml: "yaml",
  zig: "zig",
};

/** 什么后缀都没匹配上时的图标名。 */
const DEFAULT_ICON = "_default";

/** 文件名的小写扩展名，没有则 null。`name` 可以是路径，只取最后一段。 */
function extension(name: string): string | null {
  const base = name.slice(name.lastIndexOf("/") + 1);
  const at = base.lastIndexOf(".");
  if (at === -1 || at === base.length - 1) return null;
  return base.slice(at + 1).toLowerCase();
}

/** 图标未经调整的原始 SVG：按扩展名查表，查不到用默认文件图标。 */
function rawIcon(name: string): string {
  const ext = extension(name);
  const iconName = ext ? EXTENSION_TO_ICON[ext] : undefined;
  return (iconName && SVG_ICONS[iconName]) || SVG_ICONS[DEFAULT_ICON];
}

/** 收起的文件夹图标，已降饱和。 */
export function folderIconSvg(): string {
  return toned(FOLDER_ICONS.closed);
}

/** 展开的文件夹图标，已降饱和。 */
export function folderOpenIconSvg(): string {
  return toned(FOLDER_ICONS.open);
}

// --- 颜色：在 OKLab 里缩放色度 --------------------------------------------------------
//
// 用 OKLab 而不是 HSL：在 OKLab 里色度和明度是可分离的，HSL 则不然——按 HSL 缩放饱和度会把感知亮度一起拖走，
// 一组这样降饱和的图标会变成黄色发灰、蓝色几乎没变。在 OKLab 里固定 L、缩放 a/b 向量，颜色沿同等感知明度直接走向灰。
// 减少色度始终在 sRGB 色域内（色域围绕中性轴是凸的），所以这些转换不需要色域映射。

function srgbToLinear(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(channel: number): number {
  return channel <= 0.0031308 ? channel * 12.92 : 1.055 * channel ** (1 / 2.4) - 0.055;
}

function linearRgbToOklab(r: number, g: number, b: number) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

function oklabToLinearRgb(L: number, a: number, b: number): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** 把 `#rgb` 与 `#rrggbb` 解析为 0–1 的 sRGB 通道。其它格式返回 null。 */
function parseHexColor(hex: string): [number, number, number] | null {
  const body = hex.startsWith("#") ? hex.slice(1) : hex;
  if (!/^[0-9a-fA-F]+$/.test(body)) return null;
  let expanded: string;
  if (body.length === 3) {
    expanded = `${body[0]}${body[0]}${body[1]}${body[1]}${body[2]}${body[2]}`;
  } else if (body.length === 6) {
    expanded = body;
  } else {
    return null;
  }
  return [
    Number.parseInt(expanded.slice(0, 2), 16) / 255,
    Number.parseInt(expanded.slice(2, 4), 16) / 255,
    Number.parseInt(expanded.slice(4, 6), 16) / 255,
  ];
}

function toHexChannel(channel: number): string {
  const clamped = Math.min(255, Math.max(0, Math.round(channel * 255)));
  return clamped.toString(16).padStart(2, "0");
}

/** 在保持感知明度的前提下，把颜色色度拉向中性。`amount` 是保留的色度比例。非十六进制颜色原样返回。 */
export function desaturateHexColor(hex: string, amount: number): string {
  const rgb = parseHexColor(hex);
  if (!rgb) return hex;
  const [r, g, b] = rgb;
  const lab = linearRgbToOklab(srgbToLinear(r), srgbToLinear(g), srgbToLinear(b));
  const [lr, lg, lb] = oklabToLinearRgb(lab.L, lab.a * amount, lab.b * amount);
  return `#${toHexChannel(linearToSrgb(lr))}${toHexChannel(linearToSrgb(lg))}${toHexChannel(linearToSrgb(lb))}`;
}

// --- 调整与缓存 ----------------------------------------------------------------------

/** `#rgb` 与 `#rrggbb`。更长的（`#rgba`、`#rrggbbaa`）本模块不拥有，原样保留。 */
const HEX_COLOR = /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})(?![0-9a-fA-F])/g;

/** 起始 <svg 标签及其属性。 */
const SVG_OPEN = /<svg\b([^>]*)>/;

/** 调整后的 SVG，按原始 SVG 缓存：整张表在进程生命周期内至多各处理一次。 */
const cache = new Map<string, string>();

/**
 * 把图标里每个颜色拉向中性，并补上 width/height。
 *
 * 宿主的 Icon 用 react-native-svg 的 SvgXml 渲染，没有 width/height 的 SVG 不一定按 size 缩放；厂商图标多数只带 viewBox，
 * 所以这里显式写上 16×16（交给 Icon 时 size 会覆盖它）。
 */
function toned(raw: string): string {
  const hit = cache.get(raw);
  if (hit !== undefined) return hit;
  const colors = raw.replace(HEX_COLOR, (hex) => desaturateHexColor(hex, ICON_CHROMA));
  const svg = colors.replace(SVG_OPEN, (_match, attrs: string) => {
    const kept = attrs.replace(/\s(?:width|height)="[^"]*"/g, ""); // 宿主的 size 接管尺寸
    return `<svg width="16" height="16"${kept}>`;
  });
  cache.set(raw, svg);
  return svg;
}

/** 一个文件（或路径）的图标，已降饱和。查不到的扩展名用默认文件图标。 */
export function fileIconSvg(name: string): string {
  return toned(rawIcon(name));
}
