import { useCallback, useLayoutEffect, useState, type RefObject } from "react";
import { clamp } from "./number";

export type Side = "top" | "bottom" | "left" | "right";
export type Align = "start" | "center" | "end";

export interface Placement {
  position: Side;
  top: number;
  left: number;
  /** Distance from the floating element's start edge to the anchor's center (for arrows). */
  arrowOffset: number;
  anchorWidth: number;
  /** Set when the element fits on neither side: the height that keeps it on screen. */
  maxHeight?: number;
}

const SCREEN_MARGIN = 8;
const ARROW_PADDING = 10;
/** Below this, a scrolling panel is unusable, so it covers the anchor instead. */
const MIN_PANEL_HEIGHT = 160;

const opposite: Record<Side, Side> = {
  top: "bottom",
  bottom: "top",
  left: "right",
  right: "left",
};

/** Position along the cross axis for the requested alignment. */
function alignStart(anchorStart: number, anchorSize: number, size: number, align: Align) {
  if (align === "start") return anchorStart;
  if (align === "end") return anchorStart + anchorSize - size;
  return anchorStart + anchorSize / 2 - size / 2;
}

export function computePlacement(
  anchor: DOMRect,
  floating: Pick<DOMRect, "width" | "height">,
  preferred: Side,
  gap: number,
  align: Align = "center",
): Placement {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const space: Record<Side, number> = {
    top: anchor.top,
    bottom: vh - anchor.bottom,
    left: anchor.left,
    right: vw - anchor.right,
  };
  const needed = (side: Side) =>
    (side === "top" || side === "bottom" ? floating.height : floating.width) +
    gap +
    SCREEN_MARGIN;
  const fits = (side: Side) => space[side] >= needed(side);

  // Prefer the requested side, then the opposite one, then whichever has more room.
  const flipped = opposite[preferred];
  const position = fits(preferred)
    ? preferred
    : fits(flipped)
      ? flipped
      : space[preferred] >= space[flipped]
        ? preferred
        : flipped;

  if (position === "top" || position === "bottom") {
    const center = anchor.left + anchor.width / 2;
    const left = clamp(
      alignStart(anchor.left, anchor.width, floating.width, align),
      SCREEN_MARGIN,
      vw - floating.width - SCREEN_MARGIN,
    );
    const room = space[position] - gap - SCREEN_MARGIN;
    const maxHeight = fits(position)
      ? undefined
      : Math.max(room, Math.min(MIN_PANEL_HEIGHT, vh - 2 * SCREEN_MARGIN));
    const height = Math.min(floating.height, maxHeight ?? floating.height);
    const wanted = position === "top" ? anchor.top - height - gap : anchor.bottom + gap;
    return {
      position,
      left,
      top: maxHeight === undefined ? wanted : clamp(wanted, SCREEN_MARGIN, vh - height - SCREEN_MARGIN),
      maxHeight,
      arrowOffset: clamp(center - left, ARROW_PADDING, floating.width - ARROW_PADDING),
      anchorWidth: anchor.width,
    };
  }

  const center = anchor.top + anchor.height / 2;
  const top = clamp(
    alignStart(anchor.top, anchor.height, floating.height, align),
    SCREEN_MARGIN,
    vh - floating.height - SCREEN_MARGIN,
  );
  return {
    position,
    top,
    left: position === "left" ? anchor.left - floating.width - gap : anchor.right + gap,
    arrowOffset: clamp(center - top, ARROW_PADDING, floating.height - ARROW_PADDING),
    anchorWidth: anchor.width,
  };
}

interface FloatingOptions {
  anchorRef: RefObject<HTMLElement | null>;
  floatingRef: RefObject<HTMLElement | null>;
  open: boolean;
  position: Side;
  gap: number;
  align?: Align;
}

/** Measures the anchor and floating elements and keeps the placement up to date. */
export function useFloatingPlacement({
  anchorRef,
  floatingRef,
  open,
  position,
  gap,
  align = "center",
}: FloatingOptions) {
  const [placement, setPlacement] = useState<Placement | null>(null);

  const update = useCallback(() => {
    const anchor = anchorRef.current;
    const floating = floatingRef.current;
    if (!anchor || !floating) return;
    const box = floating.getBoundingClientRect();
    // the natural height, even while a `maxHeight` is applied; otherwise it would flip back and forth
    const natural = floating.scrollHeight + floating.offsetHeight - floating.clientHeight;
    const next = computePlacement(
      anchor.getBoundingClientRect(),
      { width: box.width, height: Math.max(box.height, natural) },
      position,
      gap,
      align,
    );
    setPlacement((prev) =>
      prev &&
      prev.position === next.position &&
      prev.top === next.top &&
      prev.left === next.left &&
      prev.arrowOffset === next.arrowOffset &&
      prev.anchorWidth === next.anchorWidth &&
      prev.maxHeight === next.maxHeight
        ? prev
        : next,
    );
  }, [anchorRef, floatingRef, position, gap, align]);

  useLayoutEffect(() => {
    if (!open) return;
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    // Re-measure when the floating content or the anchor change size, instead of on every render.
    const observer = new ResizeObserver(update);
    if (floatingRef.current) observer.observe(floatingRef.current);
    if (anchorRef.current) observer.observe(anchorRef.current);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      observer.disconnect();
    };
  }, [open, update, anchorRef, floatingRef]);

  return open ? placement : null;
}
