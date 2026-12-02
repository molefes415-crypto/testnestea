// Older Android System WebViews (Chrome < 111) ignore oklch() and color-mix(),
// which left the /android app borderless and grey. Serve plain-colour fallbacks
// first and keep the modern rules inside @supports so new browsers are unchanged.
const HEX: Record<string, string> = {
  "--android-background": "#000000",
  "--android-foreground": "#ffffff",
  "--android-surface": "#161616",
  "--android-control": "#1e1e1e",
  "--android-border": "#2b2b2b",
  "--android-muted": "#a9acb8",
  "--android-subtle": "#707070",
  "--android-default-accent": "#ff1a1a",
  "--android-success": "#39ff4a",
  "--android-glow": "0 0 18px var(--android-accent)",
  "--android-text-glow": "0 0 14px var(--android-accent)",
};

function split(args: string): string[] {
  const out: string[] = [];
  let depth = 0, cur = "";
  for (const c of args) {
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (c === "," && depth === 0) { out.push(cur.trim()); cur = ""; } else cur += c;
  }
  out.push(cur.trim());
  return out;
}

/** Replace each color-mix() with the colour that dominates it. */
export function flattenColorMix(css: string): string {
  let result = css;
  for (let i = result.indexOf("color-mix("); i !== -1; i = result.indexOf("color-mix(", i)) {
    let depth = 0, end = i + 9;
    for (; end < result.length; end++) {
      if (result[end] === "(") depth++;
      if (result[end] === ")" && --depth === 0) break;
    }
    const [, a = "", b = ""] = split(result.slice(i + 10, end));
    const pct = Number(/(\d+(?:\.\d+)?)%/.exec(a)?.[1] ?? 50);
    const first = a.replace(/\s*\d+(?:\.\d+)?%/, "").trim();
    const second = b.replace(/\s*\d+(?:\.\d+)?%/, "").trim();
    let pick = pct >= 50 ? first : second;
    if (pick === "transparent" && pct >= 30) pick = first;
    result = result.slice(0, i) + pick + result.slice(end + 1);
  }
  return result;
}

const MODERN = "@supports (color: color-mix(in srgb, red 50%, blue)) and (color: oklch(0 0 0))";

export function withLegacyColorFallbacks(tokens: string, css: string): string {
  const legacyTokens = `.android-reference-tokens { ${Object.entries(HEX).map(([k, v]) => `${k}: ${v};`).join(" ")} }`;
  return `${legacyTokens}\n${flattenColorMix(css)}\n${MODERN} {\n${tokens}\n${css}\n}`;
}
