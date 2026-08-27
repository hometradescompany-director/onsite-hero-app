import { describe, expect, it } from "vitest";
import { DRAG_THRESHOLD_PX, isTap, reducePan, type DragState } from "../pan";

const start = (): DragState => ({ x: 100, y: 100, ox: 0, oy: 0, moved: false });

describe("spatial pan reduction", () => {
  it("pans while a button is held", () => {
    const out = reducePan(start(), { clientX: 140, clientY: 120, buttons: 1 }, 1);
    expect(out.offset).toEqual({ x: 40, y: 20 });
    expect(out.drag?.moved).toBe(true);
  });

  it("treats sub-threshold travel as a tap, not a pan", () => {
    const out = reducePan(
      start(),
      { clientX: 100 + DRAG_THRESHOLD_PX, clientY: 100, buttons: 1 },
      1,
    );
    expect(out.drag?.moved).toBe(false);
    expect(isTap(out.drag)).toBe(true);
  });

  it("scales client pixels into space units", () => {
    const out = reducePan(start(), { clientX: 200, clientY: 100, buttons: 1 }, 2);
    expect(out.offset).toEqual({ x: 50, y: 0 });
  });

  // Regression: tapping a body stops propagation, so the wrapper never sees
  // pointerup. The next unpressed move must discard the drag rather than
  // sliding the whole map under a released pointer.
  it("discards a stale drag when no button is held", () => {
    const stale = start();
    const out = reducePan(stale, { clientX: 400, clientY: 400, buttons: 0 }, 1);
    expect(out.drag).toBeNull();
    expect(out.offset).toBeNull();
  });

  it("stays discarded across further unpressed movement", () => {
    let drag: DragState | null = start();
    for (const clientX of [300, 500, 700]) {
      const out = reducePan(drag, { clientX, clientY: 250, buttons: 0 }, 1);
      drag = out.drag;
      expect(out.offset).toBeNull();
    }
    expect(drag).toBeNull();
    // A released drag is never "moved", so the following tap still selects.
    expect(isTap(drag)).toBe(true);
  });

  it("ignores movement with no drag in progress", () => {
    expect(reducePan(null, { clientX: 9, clientY: 9, buttons: 1 }, 1)).toEqual({
      drag: null,
      offset: null,
    });
  });
});
