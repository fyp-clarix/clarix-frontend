import { useEffect, useState } from "react";

/** An element's width in pixels, kept current as it resizes. Pass the element itself (a callback ref's value). */
export function useElementWidth(element: HTMLElement | null) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return width;
}
