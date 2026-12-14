import * as THREE from "three";

// Monsoon Slate colours for code that draws on canvas or WebGL. Keep in sync with globals.css and landing.module.css.
const DARK = {
  ground: "#14181C",
  deep: "#101417",
  panel: "#1E252B",
  panel2: "#262E35",
  line: "#2E3740",
  ink: "#E4E2DC",
  mute: "#8A9399",
  brass: "#C9A66B",
  brassPressed: "#A8895A",
  sage: "#7F9A8E",
  warn: "#B86B5E",
  steel: "#7C93A8",
  clay: "#B58A6B",
  // The map world's surfaces and the scenes' sky and ground light.
  asphalt: "#1B2126",
  building: "#3B454E",
  deck: "#4A545D",
  vehicle: "#D9D6CE",
  cab: "#2B343C",
  hull: "#9DB3A8",
  sky: "#DFE4E8",
  floor: "#14181C",
  // Halos and flying particles. On the dark ground they are the accent itself.
  glowBrass: "#C9A66B",
  glowSage: "#7F9A8E",
  glowInk: "#E4E2DC",
  // The hero's travelling pulse takes each layer's colour in turn: these two ends, with glowSage at the agents
  // and glowBrass at the approval between them.
  pulseNeeds: "#D8C7A0",
  pulseRecord: "#E4E2DC",
  // The hero's seven agents, each its own soft earth pastel around the ring: sea glass, sage, celadon, moss,
  // wheat, apricot, dusty rose (2026-12-12). Cores and halos, by node.
  agentGlows: [
    "#A3D0C6",
    "#A8CBB9",
    "#B8D3AE",
    "#C8CF9A",
    "#E3C893",
    "#E9B994",
    "#DFB2AE",
  ],
  agentCores: [
    "#A3D0C6",
    "#A8CBB9",
    "#B8D3AE",
    "#C8CF9A",
    "#E3C893",
    "#E9B994",
    "#DFB2AE",
  ],
  // The pulse as it reaches each agent: first from the map (pulseNeeds mixed with that agent), then from the agent
  // before it on the ring (the two agents mixed). Mixed once in OKLab, 55% towards the agent, and written down here.
  pulseEntry: [
    "#BCCCB5",
    "#BFC9AE",
    "#C7CEA8",
    "#CFCB9D",
    "#DEC899",
    "#E2BF99",
    "#DCBCA8",
  ],
  pulseMix: [
    "#C1C3BB",
    "#A6CDBF",
    "#B1CFB3",
    "#C1D1A3",
    "#D7CB96",
    "#E6C094",
    "#E3B5A3",
  ],
  // The multi-agent world's node cores.
  agentCore: "#E4E2DC",
  // The map world's routes and relief centre. Dark keeps the brand brass; light uses green and red (2026-12-02).
  route: "#C9A66B",
  alert: "#C9A66B",
  glowAlert: "#C9A66B",
};

// The paper version (2026-12-01): the landing follows the site theme, light by default.
const LIGHT: typeof DARK = {
  ground: "#F2EFE8",
  deep: "#E9E5DC",
  panel: "#FBFAF6",
  panel2: "#E6E2D8",
  line: "#D6D1C5",
  ink: "#1A2026",
  mute: "#566169",
  brass: "#7E5F2A",
  brassPressed: "#5E461F",
  sage: "#4A6A5C",
  warn: "#9A4638",
  steel: "#4F667B",
  clay: "#8A5E3F",
  asphalt: "#DAD5CA",
  building: "#C4BDAE",
  deck: "#B8B1A3",
  vehicle: "#FBFAF6",
  cab: "#566169",
  hull: "#4A6A5C",
  sky: "#FFFFFF",
  floor: "#B8B1A3",
  // On paper a deep accent halo reads as a smudge: halos use luminous tints instead.
  // Soft, light tints of the brand bronze, sage and slate: luminous on paper without clashing (revised 2026-12-01).
  glowBrass: "#E3C893",
  glowSage: "#A8CBB9",
  glowInk: "#A9BDD0",
  // A soft wheat leaving the map, a light stone going into the paper blocks (2026-12-12).
  pulseNeeds: "#D2B57C",
  pulseRecord: "#BDB4A3",
  agentGlows: [
    "#A3D0C6",
    "#A8CBB9",
    "#B8D3AE",
    "#C8CF9A",
    "#E3C893",
    "#E9B994",
    "#DFB2AE",
  ],
  // Deeper versions of the halos, so each core reads as a point on paper.
  agentCores: [
    "#609E91",
    "#6A9982",
    "#7DA070",
    "#939B53",
    "#B49147",
    "#BC7F4D",
    "#B17975",
  ],
  pulseEntry: [
    "#BAC5A6",
    "#BDC29F",
    "#C5C698",
    "#CDC38D",
    "#DBBF89",
    "#DFB789",
    "#D9B498",
  ],
  pulseMix: [
    "#C1C3BB",
    "#A6CDBF",
    "#B1CFB3",
    "#C1D1A3",
    "#D7CB96",
    "#E6C094",
    "#E3B5A3",
  ],
  agentCore: "#7FA493",
  // On paper: delivery routes in green, the relief centre that needs help in red (2026-12-02).
  route: "#2F8A57",
  alert: "#B5483A",
  glowAlert: "#EE9A8C",
};

/** The palette scenes read. startLanding fills it for the current theme before building any scene. */
export const C: typeof DARK = { ...DARK };
let dark = true;

export function setPalette(isDark: boolean) {
  dark = isDark;
  Object.assign(C, isDark ? DARK : LIGHT);
}

/** Glows add light on the dark ground; on paper additive light vanishes, so they blend normally there. */
export const isDark = () => dark;

/** Fired on window once the landing worlds are built; the splash opens after it. */
export const LANDING_READY = "clarix:landing-ready";

export const glowBlending = (): THREE.Blending =>
  dark ? THREE.AdditiveBlending : THREE.NormalBlending;

export type CanvasFonts = {
  display: string;
  stencil: string;
  sans: string;
  mono: string;
};

/**
 * next/font gives each face a generated family name, exposed as a CSS variable on <html>.
 * Canvas text needs the real name, so read it at runtime.
 */
export function canvasFonts(): CanvasFonts {
  const cs = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) =>
    cs.getPropertyValue(name).trim() || fallback;
  return {
    display: read("--font-big-shoulders", "sans-serif"),
    stencil: read("--font-bs-stencil", "sans-serif"),
    sans: read("--font-plex-sans", "sans-serif"),
    mono: read("--font-plex-mono", "monospace"),
  };
}
