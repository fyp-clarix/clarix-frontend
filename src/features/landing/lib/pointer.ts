// One shared pointer position for every scene; the engine starts and stops tracking.

export const pointer = { x: 0, y: 0, nx: 0, ny: 0, last: -1e9 };

export function trackPointer(): () => void {
  pointer.x = window.innerWidth / 2;
  pointer.y = window.innerHeight / 2;
  const onMove = (e: PointerEvent) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.nx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ny = -((e.clientY / window.innerHeight) * 2 - 1);
    pointer.last = performance.now();
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  return () => window.removeEventListener("pointermove", onMove);
}

/** True while the pointer has moved recently; scenes drift on their own otherwise. */
export const pointerActive = (ms: number) =>
  performance.now() - pointer.last < ms;
