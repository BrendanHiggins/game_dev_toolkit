import { JSX, Show, createSignal, onCleanup, onMount } from 'solid-js';
import {
  applyWheelZoom,
  computeFitScale,
  computeZoomPan,
  formatZoomPercent,
  stepZoomIn,
  stepZoomOut,
} from '../../lib/viewportZoom';

export interface ZoomableViewportProps {
  children: JSX.Element;
  overlay?: JSX.Element;
  disabled?: boolean;
  checkerboard?: boolean;
}

export function ZoomableViewport(props: ZoomableViewportProps) {
  let containerEl: HTMLDivElement | undefined;
  let stageEl: HTMLDivElement | undefined;

  const [mode, setMode] = createSignal<'fit' | 'manual'>('fit');
  const [manualZoom, setManualZoom] = createSignal<number>(1);
  const [pan, setPan] = createSignal<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = createSignal<boolean>(false);
  const [viewportSize, setViewportSize] = createSignal<{ w: number; h: number }>({
    w: 800,
    h: 600,
  });
  const [contentSize, setContentSize] = createSignal<{ w: number; h: number }>({
    w: 256,
    h: 256,
  });

  let dragStartX = 0;
  let dragStartY = 0;
  let dragPanStartX = 0;
  let dragPanStartY = 0;

  const effectiveScale = () =>
    mode() === 'fit'
      ? computeFitScale(
          viewportSize().w,
          viewportSize().h,
          contentSize().w,
          contentSize().h,
        )
      : manualZoom();

  const isPixelated = () =>
    effectiveScale() > 1.05 ||
    Math.min(contentSize().w, contentSize().h) <= 128;

  const measureViewport = () => {
    if (!containerEl) return;
    const w = containerEl.clientWidth;
    const h = containerEl.clientHeight;
    if (w > 0 && h > 0) {
      setViewportSize({ w, h });
    }
  };

  const measureContent = () => {
    if (!stageEl || props.disabled) return;
    const canvases = stageEl.querySelectorAll('canvas');
    for (let i = 0; i < canvases.length; i++) {
      const c = canvases[i];
      if (c.offsetWidth > 0 && c.offsetHeight > 0 && c.width > 0 && c.height > 0) {
        setContentSize((prev) =>
          prev.w === c.width && prev.h === c.height
            ? prev
            : { w: c.width, h: c.height },
        );
        return;
      }
    }
  };

  const resetToFit = () => {
    setMode('fit');
    setPan({ x: 0, y: 0 });
  };

  const setActualSize = () => {
    setMode('manual');
    setManualZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleZoomStep = (direction: 'in' | 'out') => {
    const oldScale = effectiveScale();
    const nextScale =
      direction === 'in' ? stepZoomIn(oldScale) : stepZoomOut(oldScale);
    const nextPan = computeZoomPan(
      oldScale,
      nextScale,
      pan().x,
      pan().y,
      0,
      0,
    );
    setMode('manual');
    setManualZoom(nextScale);
    setPan(nextPan);
  };

  onMount(() => {
    measureViewport();
    measureContent();

    const ro = new ResizeObserver(() => {
      measureViewport();
      measureContent();
    });
    if (containerEl) ro.observe(containerEl);
    if (stageEl) ro.observe(stageEl);

    const mo = new MutationObserver(() => {
      measureContent();
    });
    if (stageEl) {
      mo.observe(stageEl, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['width', 'height', 'class'],
      });
    }

    const rafId = window.requestAnimationFrame(() => {
      measureViewport();
      measureContent();
    });

    const onWheel = (e: WheelEvent) => {
      if (props.disabled || !containerEl) return;
      if ((e.target as HTMLElement | null)?.closest('[data-viewport-hud]')) return;
      e.preventDefault();
      const rect = containerEl.getBoundingClientRect();
      const cursorOffsetX = e.clientX - rect.left - rect.width / 2;
      const cursorOffsetY = e.clientY - rect.top - rect.height / 2;
      const oldScale = effectiveScale();
      const nextScale = applyWheelZoom(oldScale, e.deltaY);
      const nextPan = computeZoomPan(
        oldScale,
        nextScale,
        pan().x,
        pan().y,
        cursorOffsetX,
        cursorOffsetY,
      );
      setMode('manual');
      setManualZoom(nextScale);
      setPan(nextPan);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (props.disabled || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = document.activeElement as HTMLElement | null;
      if (el) {
        const tag = el.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
          return;
        }
      }
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        handleZoomStep('in');
      } else if (e.key === '-') {
        e.preventDefault();
        handleZoomStep('out');
      } else if (e.key === '0') {
        e.preventDefault();
        resetToFit();
      } else if (e.key === '1') {
        e.preventDefault();
        setActualSize();
      }
    };

    containerEl?.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);

    onCleanup(() => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      mo.disconnect();
      containerEl?.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
    });
  });

  const handlePointerDown = (e: PointerEvent) => {
    if (props.disabled) return;
    if (e.button !== 0 && e.button !== 1) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-viewport-hud], button')) return;

    setIsPanning(true);
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragPanStartX = pan().x;
    dragPanStartY = pan().y;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent) => {
    if (!isPanning()) return;
    setPan({
      x: dragPanStartX + (e.clientX - dragStartX),
      y: dragPanStartY + (e.clientY - dragStartY),
    });
  };

  const handlePointerUp = (e: PointerEvent) => {
    if (!isPanning()) return;
    setIsPanning(false);
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore if capture already released
    }
  };

  const handleDblClick = (e: MouseEvent) => {
    if (props.disabled) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-viewport-hud], button')) return;
    resetToFit();
  };

  return (
    <div
      ref={containerEl}
      class={`flex-1 flex flex-col items-center justify-center min-w-0 min-h-0 overflow-hidden relative bg-[#2b2d30] ${
        props.disabled
          ? 'p-6 pb-16'
          : isPanning()
            ? 'select-none cursor-grabbing'
            : 'select-none cursor-grab'
      }`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDblClick={handleDblClick}
    >
      <Show
        when={!props.disabled}
        fallback={
          <div ref={stageEl} class="w-full h-full flex items-center justify-center">
            {props.children}
          </div>
        }
      >
        <div
          ref={stageEl}
          class={`dcc-zoom-stage inline-flex items-center justify-center shrink-0 rounded-[2px] border border-[#1c1d1f] shadow-lg ${
            props.checkerboard ? 'dcc-checkerboard' : 'bg-[#1e2022]'
          } ${isPixelated() ? 'dcc-zoom-pixelated' : ''}`}
          style={{
            transform: `translate(${pan().x}px, ${pan().y}px) scale(${effectiveScale()})`,
            'transform-origin': 'center center',
          }}
        >
          {props.children}
        </div>
      </Show>

      {/* Top-right Zoom HUD */}
      <Show when={!props.disabled}>
        <div
          data-viewport-hud="true"
          class="absolute top-3 right-3 z-20 flex items-center gap-1 bg-[#26282b]/95 backdrop-blur-xs border border-[#1c1d1f] p-1 rounded-[4px] shadow-lg font-mono text-[11px]"
        >
          <button
            type="button"
            class="h-6 w-6 flex items-center justify-center rounded-[2px] bg-[#383b40] hover:bg-[#444850] text-[#f0f3f6] border border-[#1c1d1f] cursor-pointer"
            onClick={() => handleZoomStep('out')}
            title="Zoom Out (-)"
          >
            -
          </button>
          <button
            type="button"
            class="h-6 min-w-[48px] px-1.5 flex items-center justify-center rounded-[2px] bg-[#141517] hover:bg-[#1e2022] text-[#e2e8f0] border border-[#1c1d1f] cursor-pointer"
            onClick={setActualSize}
            title="Set 100% / 1:1 (1)"
          >
            {formatZoomPercent(effectiveScale())}
          </button>
          <button
            type="button"
            class="h-6 w-6 flex items-center justify-center rounded-[2px] bg-[#383b40] hover:bg-[#444850] text-[#f0f3f6] border border-[#1c1d1f] cursor-pointer"
            onClick={() => handleZoomStep('in')}
            title="Zoom In (+)"
          >
            +
          </button>

          <div class="h-4 w-px bg-[#1c1d1f] mx-0.5" />

          <button
            type="button"
            class={`h-6 px-2 rounded-[2px] border cursor-pointer transition-colors ${
              mode() === 'fit'
                ? 'bg-[#0e70c0] text-white border-[#005f9e]'
                : 'bg-[#383b40] hover:bg-[#444850] text-[#cbd5e1] border-[#1c1d1f]'
            }`}
            onClick={resetToFit}
            title="Fit to Viewport (0 or Double-click)"
          >
            FIT
          </button>
          <button
            type="button"
            class={`h-6 px-2 rounded-[2px] border cursor-pointer transition-colors ${
              mode() === 'manual' && Math.abs(manualZoom() - 1) < 0.01
                ? 'bg-[#0e70c0] text-white border-[#005f9e]'
                : 'bg-[#383b40] hover:bg-[#444850] text-[#cbd5e1] border-[#1c1d1f]'
            }`}
            onClick={setActualSize}
            title="Actual Pixel Size 100% (1)"
          >
            1:1
          </button>
        </div>
      </Show>

      {/* Bottom Action Bar Overlay */}
      <Show when={props.overlay}>
        <div
          data-viewport-hud="true"
          class="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100%-2rem)]"
        >
          {props.overlay}
        </div>
      </Show>
    </div>
  );
}
