// Monsoon Slate colours for code that draws on canvas or WebGL. Keep in sync with globals.css and landing.module.css.
export const C = {
  ground: "#14181C",
  deep: "#101417",
  panel: "#1E252B",
  panel2: "#262E35",
  line: "#2E3740",
  ink: "#E4E2DC",
  mute: "#8A9399",
  brass: "#C9A66B",
  sage: "#7F9A8E",
  warn: "#B86B5E",
  steel: "#7C93A8",
  clay: "#B58A6B",
} as const;

export type CanvasFonts = { display: string; stencil: string; sans: string; mono: string };

/**
 * next/font gives each face a generated family name, exposed as a CSS variable on <html>.
 * Canvas text needs the real name, so read it at runtime.
 */
export function canvasFonts(): CanvasFonts {
  const cs = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
  return {
    display: read("--font-big-shoulders", "sans-serif"),
    stencil: read("--font-bs-stencil", "sans-serif"),
    sans: read("--font-plex-sans", "sans-serif"),
    mono: read("--font-plex-mono", "monospace"),
  };
}
