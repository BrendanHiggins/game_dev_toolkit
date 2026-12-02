import { describe, it, expect } from 'vitest';
import {
  MAX_ZOOM,
  MIN_ZOOM,
  ZOOM_STEPS,
  applyWheelZoom,
  computeFitScale,
  computeZoomPan,
  formatZoomPercent,
  stepZoomIn,
  stepZoomOut,
} from '../../src/renderer/src/lib/viewportZoom';

describe('viewportZoom utilities', () => {
  it('scales small canvases up sharply and large canvases down to fit viewport', () => {
    // 64x64 texture in an 800x600 viewport -> avail 736x480 -> scale 7.5x
    const smallFit = computeFitScale(800, 600, 64, 64);
    expect(smallFit).toBeGreaterThan(5);
    expect(smallFit).toBeCloseTo(480 / 64, 4);

    // 2048x2048 texture in 800x600 viewport -> avail 480 / 2048 < 0.5x
    const largeFit = computeFitScale(800, 600, 2048, 2048);
    expect(largeFit).toBeLessThan(0.5);
    expect(largeFit).toBeCloseTo(480 / 2048, 4);

    // Non-square aspect ratio chooses tightest axis
    const wideFit = computeFitScale(800, 600, 400, 100);
    expect(wideFit).toBeCloseTo(736 / 400, 4);

    // Clamping & invalid content guard
    expect(computeFitScale(800, 600, 0, 100)).toBe(1);
    expect(computeFitScale(4000, 4000, 2, 2)).toBe(MAX_ZOOM);
    expect(computeFitScale(200, 200, 10000, 10000)).toBe(MIN_ZOOM);
  });

  it('steps zoom in and out monotonically along ZOOM_STEPS', () => {
    let z = ZOOM_STEPS[0];
    const visited = [z];
    for (let i = 0; i < ZOOM_STEPS.length + 2; i++) {
      const next = stepZoomIn(z);
      expect(next).toBeGreaterThanOrEqual(z);
      z = next;
      visited.push(z);
    }
    expect(z).toBe(MAX_ZOOM);

    for (let i = 0; i < ZOOM_STEPS.length + 2; i++) {
      const prev = stepZoomOut(z);
      expect(prev).toBeLessThanOrEqual(z);
      z = prev;
    }
    expect(z).toBe(ZOOM_STEPS[0]);
  });

  it('applies bounded wheel zoom based on deltaY sign', () => {
    expect(applyWheelZoom(1, -100)).toBeGreaterThan(1);
    expect(applyWheelZoom(1, 100)).toBeLessThan(1);
    expect(applyWheelZoom(MAX_ZOOM, -100)).toBe(MAX_ZOOM);
    expect(applyWheelZoom(MIN_ZOOM, 100)).toBe(MIN_ZOOM);
  });

  it('preserves cursor-anchored content coordinates when zooming', () => {
    const oldScale = 2;
    const newScale = 4;
    const panX = 30;
    const panY = -20;
    const cursorX = 100;
    const cursorY = 60;

    const next = computeZoomPan(oldScale, newScale, panX, panY, cursorX, cursorY);
    // Content-space point under cursor before zoom: (cursor - pan) / oldScale
    const contentXBefore = (cursorX - panX) / oldScale;
    const contentYBefore = (cursorY - panY) / oldScale;
    const contentXAfter = (cursorX - next.x) / newScale;
    const contentYAfter = (cursorY - next.y) / newScale;

    expect(contentXAfter).toBeCloseTo(contentXBefore, 6);
    expect(contentYAfter).toBeCloseTo(contentYBefore, 6);
  });

  it('formats scale percentages cleanly', () => {
    expect(formatZoomPercent(0.5)).toBe('50%');
    expect(formatZoomPercent(1)).toBe('100%');
    expect(formatZoomPercent(8)).toBe('800%');
  });
});
