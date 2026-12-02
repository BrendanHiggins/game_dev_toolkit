export const ZOOM_STEPS = [
  0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 32,
] as const;

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 32;

export function computeFitScale(
  viewportW: number,
  viewportH: number,
  contentW: number,
  contentH: number,
  padX = 64,
  padY = 120,
): number {
  if (contentW <= 0 || contentH <= 0) return 1;
  const availW = Math.max(64, viewportW - padX);
  const availH = Math.max(64, viewportH - padY);
  const scale = Math.min(availW / contentW, availH / contentH);
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, scale));
}

export function stepZoomIn(currentScale: number): number {
  for (let i = 0; i < ZOOM_STEPS.length; i++) {
    if (ZOOM_STEPS[i] > currentScale * 1.02) {
      return ZOOM_STEPS[i];
    }
  }
  return MAX_ZOOM;
}

export function stepZoomOut(currentScale: number): number {
  for (let i = ZOOM_STEPS.length - 1; i >= 0; i--) {
    if (ZOOM_STEPS[i] < currentScale * 0.98) {
      return ZOOM_STEPS[i];
    }
  }
  return ZOOM_STEPS[0];
}

export function applyWheelZoom(currentScale: number, deltaY: number): number {
  const factor = deltaY < 0 ? 1.18 : 1 / 1.18;
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, currentScale * factor));
}

export function computeZoomPan(
  oldScale: number,
  newScale: number,
  panX: number,
  panY: number,
  cursorOffsetX: number,
  cursorOffsetY: number,
): { x: number; y: number } {
  const ratio = newScale / Math.max(oldScale, 0.0001);
  return {
    x: cursorOffsetX - (cursorOffsetX - panX) * ratio,
    y: cursorOffsetY - (cursorOffsetY - panY) * ratio,
  };
}

export function formatZoomPercent(scale: number): string {
  return `${Math.round(scale * 100)}%`;
}
