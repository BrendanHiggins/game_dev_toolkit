import { createEffect, For, onCleanup } from 'solid-js';
import { GradientStop, renderGradientToCanvas } from '../../lib/gradient';

export interface GradientRampProps {
  stops: GradientStop[];
  selectedStopId: string;
  imageCache: Map<string, HTMLImageElement>;
  textureVersion?: number;
  onSelectStop: (id: string) => void;
  onMoveStop: (id: string, newPos: number) => void;
  onAddStopAt: (pos: number) => void;
  onDragStateChange?: (dragging: boolean) => void;
}

export function GradientRamp(props: GradientRampProps) {
  let trackRef: HTMLDivElement | undefined;
  let previewCanvasRef: HTMLCanvasElement | undefined;
  let cleanupListeners: (() => void) | null = null;

  const drawPreviewBar = () => {
    if (!previewCanvasRef || props.stops.length === 0) return;
    renderGradientToCanvas(
      previewCanvasRef,
      256,
      'linear',
      'e',
      props.stops,
      props.imageCache,
      28,
    );
  };

  createEffect(() => {
    props.textureVersion;
    props.stops.length;
    props.stops.forEach((s) => {
      s.mode;
      s.color;
      s.alpha;
      s.pos;
      s.textureDataUrl;
      s.textureFit;
    });
    drawPreviewBar();
  });

  onCleanup(() => {
    cleanupListeners?.();
    cleanupListeners = null;
  });

  const computePercentFromClientX = (clientX: number): number => {
    if (!trackRef) return 0;
    const rect = trackRef.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    const raw = ((clientX - rect.left) / rect.width) * 100;
    return Math.round(Math.max(0, Math.min(100, raw)));
  };

  const handleStopPointerDown = (e: PointerEvent, stopId: string) => {
    e.preventDefault();
    e.stopPropagation();
    cleanupListeners?.();

    props.onSelectStop(stopId);
    props.onDragStateChange?.(true);

    const onMove = (ev: PointerEvent) => {
      props.onMoveStop(stopId, computePercentFromClientX(ev.clientX));
    };

    const onUp = () => {
      props.onDragStateChange?.(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      cleanupListeners = null;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    cleanupListeners = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  };

  const handleBarDoubleClick = (e: MouseEvent) => {
    const pos = computePercentFromClientX(e.clientX);
    props.onAddStopAt(pos);
  };

  return (
    <div class="flex flex-col gap-1.5 select-none">
      <div class="flex items-center justify-between font-mono text-[10px] text-[#8b949e]">
        <span>RAMP PREVIEW (DRAG STOPS)</span>
        <span>DBL-CLICK TO ADD</span>
      </div>

      <div class="relative pt-1 pb-5 px-2 bg-[#141414] border border-[#2c2c2c] rounded-[3px]">
        {/* Checkerboard + Live Ramp Canvas */}
        <div
          ref={trackRef}
          onDblClick={handleBarDoubleClick}
          class="relative w-full h-8 rounded-[2px] border border-[#2c2c2c] overflow-hidden cursor-crosshair"
          style={{
            'background-image':
              'linear-gradient(45deg, #252525 25%, transparent 25%), linear-gradient(-45deg, #252525 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #252525 75%), linear-gradient(-45deg, transparent 75%, #252525 75%)',
            'background-size': '10px 10px',
            'background-position': '0 0, 0 5px, 5px -5px, -5px 0px',
          }}
        >
          <canvas ref={previewCanvasRef} class="w-full h-full block" />
        </div>

        {/* Draggable Handles Row */}
        <div class="relative w-full h-0">
          <For each={props.stops}>
            {(stop) => {
              const isSelected = () => props.selectedStopId === stop.id;
              return (
                <button
                  type="button"
                  onPointerDown={(e) => handleStopPointerDown(e, stop.id)}
                  onClick={() => props.onSelectStop(stop.id)}
                  style={{ left: `${stop.pos}%` }}
                  class={`absolute -top-1 -translate-x-1/2 flex flex-col items-center cursor-ew-resize group focus:outline-none ${
                    isSelected() ? 'z-20' : 'z-10'
                  }`}
                  title={`${stop.mode === 'texture' ? stop.textureName || 'Texture' : stop.color} (${stop.pos}%)`}
                >
                  {/* Triangle Pointer */}
                  <div
                    class={`w-0 h-0 border-l-[5px] border-r-[5px] border-b-[6px] border-l-transparent border-r-transparent ${
                      isSelected() ? 'border-b-[#0e70c0]' : 'border-b-[#e2e8f0] group-hover:border-b-white'
                    }`}
                  />
                  {/* Swatch Handle */}
                  <div
                    class={`w-3.5 h-3.5 rounded-[2px] border shadow-md transition-transform ${
                      isSelected()
                        ? 'border-[#0e70c0] ring-2 ring-[#0e70c0]/60 scale-110'
                        : 'border-[#111111] ring-1 ring-white/40 group-hover:scale-105'
                    }`}
                    style={
                      stop.mode === 'texture' && stop.textureDataUrl
                        ? {
                            'background-image': `url(${stop.textureDataUrl})`,
                            'background-size': 'cover',
                            'background-position': 'center',
                          }
                        : { 'background-color': stop.color }
                    }
                  />
                </button>
              );
            }}
          </For>
        </div>
      </div>
    </div>
  );
}
