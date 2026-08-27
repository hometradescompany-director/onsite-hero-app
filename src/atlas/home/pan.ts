/**
 * Pure camera-pan reduction for the Atlas spatial stage.
 *
 * Kept out of the component so the stuck-drag regression — a body swallowing
 * `pointerup`, leaving the wrapper convinced a drag is still underway — can be
 * exercised without a DOM.
 */

export interface DragState {
  /** Pointer position where the drag began, in client pixels. */
  x: number;
  y: number;
  /** Camera offset at the moment the drag began, in space units. */
  ox: number;
  oy: number;
  /** Whether the pointer has travelled far enough to count as a drag. */
  moved: boolean;
}

export interface PointerSample {
  clientX: number;
  clientY: number;
  /** Bitmask of held buttons. 0 means the pointer is no longer pressed. */
  buttons: number;
}

export interface PanOutcome {
  /** The drag to keep. `null` means the drag is over and must be discarded. */
  drag: DragState | null;
  /** The camera offset to apply, or `null` to leave the camera untouched. */
  offset: { x: number; y: number } | null;
}

/** Movement below this many client pixels is a tap, not a pan. */
export const DRAG_THRESHOLD_PX = 3;

/**
 * Reduce one pointermove against the current drag.
 *
 * A sample with no button held ends the drag and never moves the camera: that
 * is the release the stage did not observe.
 */
export function reducePan(
  drag: DragState | null,
  sample: PointerSample,
  scale: number,
): PanOutcome {
  if (!drag) return { drag: null, offset: null };
  if (sample.buttons === 0) return { drag: null, offset: null };

  const dx = sample.clientX - drag.x;
  const dy = sample.clientY - drag.y;
  const moved =
    drag.moved || Math.abs(dx) > DRAG_THRESHOLD_PX || Math.abs(dy) > DRAG_THRESHOLD_PX;

  return {
    drag: { ...drag, moved },
    offset: { x: drag.ox + dx / scale, y: drag.oy + dy / scale },
  };
}

/** A tap is a completed drag that never crossed the movement threshold. */
export function isTap(drag: DragState | null): boolean {
  return !drag?.moved;
}
