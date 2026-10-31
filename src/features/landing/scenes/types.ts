import type { CanvasFonts } from "../theme";

export interface Scene {
  /** p is scroll progress through the world (0–1); t is the frame timestamp in ms. */
  render(p: number, t: number, still?: boolean): void;
  resize(): void;
  /** Screen point the next world's iris opens from, or null for the screen centre. */
  origin(): [number, number] | null;
  dispose(): void;
}

export interface SceneContext {
  fonts: CanvasFonts;
  reducedMotion: boolean;
  /** Called once, the first time the agents world renders, to flip the event header. */
  onAgentsEnter?: () => void;
}
