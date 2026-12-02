import { createSignal, createEffect, onMount, Show } from 'solid-js';
import {
  generateNormalMap,
  generateAmbientOcclusionMap,
  generateCurvatureMap,
  NormalMapOptions,
} from '../lib/normalMap';
import { useIncomingImage } from '../lib/assetHandoff';
import { loadRandomTexture } from '../lib/bundledTextures';
import { Button } from '../components/ui/Button';
import { Slider } from '../components/ui/Slider';
import { Select } from '../components/ui/Select';
import { Checkbox } from '../components/ui/Checkbox';
import { WorkstationPanel } from '../components/workstation/WorkstationPanel';
import { ZoomableViewport } from '../components/workstation/ZoomableViewport';
import { MeshViewer } from '../three/MeshViewer';

export interface ToolProps {
  onRegisterCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onSetStatus?: (status: string) => void;
  onSetResolution?: (res: string) => void;
}

export function NormalMapTool(props: ToolProps) {
  let sourceCanvasRef: HTMLCanvasElement | undefined;
  let normalCanvasRef: HTMLCanvasElement | undefined;

  const [strength, setStrength] = createSignal<number>(2.5);
  const [invertR, setInvertR] = createSignal<boolean>(false);
  const [invertG, setInvertG] = createSignal<boolean>(false);
  const [heightSource, setHeightSource] = createSignal<NormalMapOptions['heightSource']>('luminance');
  const [mapType, setMapType] = createSignal<'normal' | 'ao' | 'curvature'>('normal');
  const [aoRadius, setAoRadius] = createSignal<number>(4);
  const [viewMode, setViewMode] = createSignal<'2d' | '3d'>('2d');
  const [hasSource, setHasSource] = createSignal<boolean>(false);
  const [renderVersion, setRenderVersion] = createSignal<number>(0);

  const loadRandomSample = async () => {
    const tex = await loadRandomTexture();
    if (!sourceCanvasRef) return;
    sourceCanvasRef.width = tex.image.width;
    sourceCanvasRef.height = tex.image.height;
    const ctx = sourceCanvasRef.getContext('2d')!;
    ctx.drawImage(tex.image, 0, 0);
    setHasSource(true);
    renderNormalMap();
  };

  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        if (!sourceCanvasRef) return;
        sourceCanvasRef.width = img.width;
        sourceCanvasRef.height = img.height;
        const ctx = sourceCanvasRef.getContext('2d')!;
        ctx.drawImage(img, 0, 0);
        setHasSource(true);
        renderNormalMap();
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleNativeOpen = async () => {
    if (window.api?.openImage) {
      const res = await window.api.openImage();
      if (!res.canceled && res.dataUrl) {
        const img = new Image();
        img.onload = () => {
          if (!sourceCanvasRef) return;
          sourceCanvasRef.width = img.width;
          sourceCanvasRef.height = img.height;
          const ctx = sourceCanvasRef.getContext('2d')!;
          ctx.drawImage(img, 0, 0);
          setHasSource(true);
          renderNormalMap();
        };
        img.src = res.dataUrl;
      }
    }
  };

  const renderNormalMap = () => {
    if (!hasSource() || !sourceCanvasRef || !normalCanvasRef) return;

    const mt = mapType();
    const vm = viewMode();
    let computed: HTMLCanvasElement;

    if (vm === '2d' && mt === 'ao') {
      props.onSetStatus?.('COMPUTING AMBIENT OCCLUSION...');
      computed = generateAmbientOcclusionMap(sourceCanvasRef, {
        strength: strength(),
        radius: aoRadius(),
        heightSource: heightSource(),
      });
    } else if (vm === '2d' && mt === 'curvature') {
      props.onSetStatus?.('COMPUTING CURVATURE MAP...');
      computed = generateCurvatureMap(sourceCanvasRef, {
        strength: strength(),
        heightSource: heightSource(),
      });
    } else {
      props.onSetStatus?.('COMPUTING NORMAL MAP...');
      computed = generateNormalMap(sourceCanvasRef, {
        strength: strength(),
        invertR: invertR(),
        invertG: invertG(),
        heightSource: heightSource(),
      });
    }

    normalCanvasRef.width = computed.width;
    normalCanvasRef.height = computed.height;
    const nctx = normalCanvasRef.getContext('2d')!;
    nctx.drawImage(computed, 0, 0);

    setRenderVersion((v) => v + 1);
    props.onSetResolution?.(`${computed.width}x${computed.height}`);
    props.onRegisterCanvas?.(normalCanvasRef);
    props.onSetStatus?.('READY');
  };

  onMount(() => {
    const hadIncoming = useIncomingImage('normalmap', (img, name) => {
      if (!sourceCanvasRef) return;
      sourceCanvasRef.width = img.width;
      sourceCanvasRef.height = img.height;
      sourceCanvasRef.getContext('2d')!.drawImage(img, 0, 0);
      setHasSource(true);
      renderNormalMap();
      props.onSetStatus?.(`LOADED INTO NORMAL MAP: ${name}`);
    });
    if (!hadIncoming) {
      void loadRandomSample();
    }
  });

  createEffect(() => {
    strength();
    invertR();
    invertG();
    heightSource();
    mapType();
    aoRadius();
    viewMode();
    renderNormalMap();
  });

  const handleExport = async () => {
    if (!normalCanvasRef) return;
    const dataUrl = normalCanvasRef.toDataURL('image/png');
    const fileMap = {
      normal: 'normal_map_export.png',
      ao: 'ambient_occlusion_export.png',
      curvature: 'curvature_map_export.png',
    } as const;
    const defaultName = fileMap[mapType()];
    if (window.api?.saveImage) {
      await window.api.saveImage(dataUrl, defaultName);
    } else {
      const a = document.createElement('a');
      a.download = defaultName;
      a.href = dataUrl;
      a.click();
    }
  };

  return (
    <div class="flex-1 flex min-h-0 min-w-0 overflow-hidden bg-[#2b2d30]">
      {/* Hidden Source Canvas */}
      <canvas ref={sourceCanvasRef} class="hidden" />

      {/* Main Viewport Area */}
      <ZoomableViewport
        disabled={viewMode() === '3d'}
        overlay={
          <div class="flex items-center gap-1.5 bg-[#26282b]/90 backdrop-blur-xs border border-[#1c1d1f] p-1.5 rounded-[4px] shadow-lg">
            <Button
              size="xs"
              variant={viewMode() === '2d' && mapType() === 'normal' ? 'accent' : 'default'}
              onClick={() => {
                setMapType('normal');
                setViewMode('2d');
              }}
            >
              NORMAL
            </Button>
            <Button
              size="xs"
              variant={viewMode() === '2d' && mapType() === 'ao' ? 'accent' : 'default'}
              onClick={() => {
                setMapType('ao');
                setViewMode('2d');
              }}
            >
              AO MAP
            </Button>
            <Button
              size="xs"
              variant={viewMode() === '2d' && mapType() === 'curvature' ? 'accent' : 'default'}
              onClick={() => {
                setMapType('curvature');
                setViewMode('2d');
              }}
            >
              CURVATURE
            </Button>
            <Button
              size="xs"
              variant={viewMode() === '3d' ? 'accent' : 'default'}
              onClick={() => setViewMode('3d')}
            >
              3D LIT MESH
            </Button>
            <div class="h-4 w-px bg-[#1c1d1f] mx-0.5" />
            <Button size="xs" variant="primary" onClick={handleExport}>
              EXPORT PNG
            </Button>
          </div>
        }
      >
        {/* 2D Viewport */}
        <div class={viewMode() === '2d' ? 'flex items-center justify-center' : 'hidden'}>
          <canvas
            ref={(el) => {
              normalCanvasRef = el;
              props.onRegisterCanvas?.(el);
            }}
            class="shadow-md rounded-[2px]"
          />
        </div>

        {/* 3D Viewport */}
        <div
          class={`w-full h-full max-h-[75vh] border border-[#1c1d1f] rounded-[4px] overflow-hidden ${
            viewMode() === '3d' ? 'block' : 'hidden'
          }`}
        >
          <MeshViewer
            normalCanvas={() => {
              renderVersion();
              return normalCanvasRef || null;
            }}
          />
        </div>
      </ZoomableViewport>

      {/* Right Controls Panel */}
      <div class="w-96 shrink-0 min-h-0 bg-[#26282b] border-l border-[#1c1d1f] flex flex-col overflow-y-auto dcc-scroll p-3 gap-3">
        <WorkstationPanel title="INPUT HEIGHTMAP" badge="SOURCE">
          <div class="flex flex-col gap-2">
            <Button size="sm" variant="default" onClick={handleNativeOpen}>
              BROWSE IMAGE FILE...
            </Button>
            <label class="flex items-center justify-center h-8 px-3 text-[12px] bg-[#383b40] hover:bg-[#444850] text-[#f0f3f6] border border-[#1c1d1f] rounded-[3px] cursor-pointer transition-colors">
              <span>UPLOAD LOCAL FILE</span>
              <input
                type="file"
                accept="image/*"
                class="sr-only"
                onChange={(e) => {
                  const file = e.currentTarget.files?.[0];
                  if (file) handleFileUpload(file);
                }}
              />
            </label>
            <Button size="xs" variant="outline" onClick={() => void loadRandomSample()}>
              LOAD RANDOM TEXTURE
            </Button>
          </div>
        </WorkstationPanel>

        <WorkstationPanel title="NORMAL FILTER CONFIG" badge="SOBEL">
          <Slider
            label="Bump / Map Strength"
            value={strength()}
            min={0.1}
            max={10.0}
            step={0.1}
            onChange={(val) => setStrength(val)}
          />
          <Show when={mapType() === 'ao'}>
            <Slider
              label="AO Sample Radius"
              value={aoRadius()}
              min={1}
              max={16}
              unit="px"
              onChange={(val) => setAoRadius(val)}
            />
          </Show>
          <Select
            label="Height Extraction Channel"
            value={heightSource()}
            options={[
              { label: 'Luminance (Default)', value: 'luminance' },
              { label: 'Red Channel', value: 'red' },
              { label: 'Green Channel', value: 'green' },
              { label: 'Blue Channel', value: 'blue' },
              { label: 'Alpha Channel', value: 'alpha' },
            ]}
            onChange={(val) => setHeightSource(val as any)}
          />
          <div class="flex flex-col gap-2 pt-2 border-t border-[#1c1d1f]">
            <Checkbox
              label="Invert X (Red)"
              checked={invertR()}
              onChange={(c) => setInvertR(c)}
            />
            <Checkbox
              label="Invert Y (Green - DirectX Format)"
              checked={invertG()}
              onChange={(c) => setInvertG(c)}
            />
          </div>
        </WorkstationPanel>
      </div>
    </div>
  );
}
