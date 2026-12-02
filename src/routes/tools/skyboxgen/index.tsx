import { createSignal, createEffect, Component } from "solid-js";
import * as proc from "~/lib/procedural";

type SkyboxState = {
  zenith: string;
  horizon: string;
  midTop: string;
  midLow: string;
  stars: number;
  nebula: boolean;
  nebulaColor: string;
  nebulaIntensity: number;
  nebulaLayers: number;
  seed: number;
  // reflection settings
  reflection: boolean;
  reflectionIntensity: number;
  reflectionWaves: number;
  reflectionY: number;
  reflectionBlur: number;
  reflectionBrightness: number;
};

const SkyboxGenerator: Component = () => {
  const [actualCanvas, setActualCanvas] = createSignal<HTMLCanvasElement | null>(null);
  const [isRendering, setIsRendering] = createSignal(false);
  const [history, setHistory] = createSignal<SkyboxState[]>([]);

  // State Signals
  const [zenith, setZenith] = createSignal("#020414");
  const [horizon, setHorizon] = createSignal("#000000");
  const [midTop, setMidTop] = createSignal("#081229");
  const [midLow, setMidLow] = createSignal("#261036");
  const [stars, setStars] = createSignal(5000);
  const [nebula, setNebula] = createSignal(true);
  const [nebColor, setNebColor] = createSignal("#5b21b6");
  const [nebIntensity, setNebIntensity] = createSignal(40);
  const [nebLayers, setNebLayers] = createSignal(2);
  const [seed, setSeed] = createSignal(Math.random() * 10000);
  const [resolution, setResolution] = createSignal(2048);

  // Reflection controls
  const [reflection, setReflection] = createSignal(true);
  const [reflectionIntensity, setReflectionIntensity] = createSignal(100); // percent
  const [reflectionWaves, setReflectionWaves] = createSignal(0); // wave strength (integer)
  const [reflectionY, setReflectionY] = createSignal(75); // percent from top where reflection starts (default 75%)
  const [reflectionBlur, setReflectionBlur] = createSignal(0); // blur in px
  const [reflectionBrightness, setReflectionBrightness] = createSignal(140); // percent (100 = unchanged)
  const raf = () => new Promise((r) => requestAnimationFrame(r));

  const saveState = () => {
    const current = {
      zenith: zenith(),
      horizon: horizon(),
      midTop: midTop(),
      midLow: midLow(),
      stars: stars(),
      nebula: nebula(),
      nebulaColor: nebColor(),
      nebulaIntensity: nebIntensity(),
      nebulaLayers: nebLayers(),
      seed: seed(),
      // reflection
      reflection: reflection(),
      reflectionIntensity: reflectionIntensity(),
      reflectionWaves: reflectionWaves(),
      reflectionY: reflectionY(),
      reflectionBlur: reflectionBlur(),
      reflectionBrightness: reflectionBrightness(),
    };
    setHistory([...history().slice(-10), current]);
  };

  const undo = () => {
    const h = history();
    if (h.length === 0) return;
    const last = h[h.length - 1];
    setZenith(last.zenith);
    setHorizon(last.horizon);
    setMidTop(last.midTop);
    setMidLow(last.midLow);
    setStars(last.stars);
    setNebula(last.nebula);
    setNebColor(last.nebulaColor);
    setNebIntensity(last.nebulaIntensity);
    setNebLayers(last.nebulaLayers);
    setSeed(last.seed);
    // restore reflection settings
    setReflection(last.reflection ?? false);
    setReflectionIntensity(last.reflectionIntensity ?? 100);
    setReflectionWaves(last.reflectionWaves ?? 2);
    setReflectionY(last.reflectionY ?? 75);
    setReflectionBlur(last.reflectionBlur ?? 2);
    setReflectionBrightness(last.reflectionBrightness ?? 110);
    setHistory(h.slice(0, -1));
  };

  const renderPipeline = async () => {
    const canvas = actualCanvas();
    if (!canvas) return;

    setIsRendering(true);
    await raf();
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const w = resolution(),
      h = resolution() / 2;
    canvas.width = w;
    canvas.height = h;

    // render to an offscreen `base` first so reflections always sample the final sky
    const base = document.createElement("canvas");
    base.width = w;
    base.height = h;
    const baseCtx = base.getContext("2d", { willReadFrequently: true })!;

    // 1. Atmosphere Gradient (render into `base`)
    const grad = baseCtx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, zenith());
    grad.addColorStop(0.3, midTop());
    grad.addColorStop(0.7, midLow());
    grad.addColorStop(1, horizon());
    baseCtx.fillStyle = grad;
    baseCtx.fillRect(0, 0, w, h);

    // 2. Procedural Nebula (Asynchronous) — render into `base`
    if (nebula()) {
      const noiseData = proc.createNoise(seed());
      const off = document.createElement("canvas");
      const scale = 0.25;
      off.width = w * scale;
      off.height = h * scale;
      const octx = off.getContext("2d")!;
      const img = octx.createImageData(off.width, off.height);
      const color = nebColor().replace("#", "");
      const [rc, gc, bc] = [
        parseInt(color.slice(0, 2), 16),
        parseInt(color.slice(2, 4), 16),
        parseInt(color.slice(4, 6), 16),
      ];

      for (let y = 0; y < off.height; y++) {
        for (let x = 0; x < off.width; x++) {
          let v = 0;
          for (let L = 0; L < nebLayers(); L++) {
            v += proc.getFBm(x / 32, y / 32, 4, 0.5, noiseData) * (1 / (L + 1));
          }
          const idx = (y * off.width + x) * 4;
          const intens = v * (nebIntensity() / 100);
          img.data[idx] = rc * intens;
          img.data[idx + 1] = gc * intens;
          img.data[idx + 2] = bc * intens;
          img.data[idx + 3] = 255 * intens;
        }
      }
      octx.putImageData(img, 0, 0);
      baseCtx.globalCompositeOperation = "lighter";
      baseCtx.filter = "blur(10px)";
      baseCtx.drawImage(off, 0, 0, w, h);
      baseCtx.filter = "none";
      baseCtx.globalCompositeOperation = "source-over";
    }

    // 3. Stars (Seeded) — render into `base`
    baseCtx.fillStyle = "white";
    const rng = proc.seededRandom(seed());
    for (let i = 0; i < stars(); i++) {
      baseCtx.globalAlpha = rng();
      baseCtx.fillRect(rng() * w, rng() * h, 1.2, 1.2);
    }

    // commit finished sky to the visible canvas so reflection samples the final image
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(base, 0, 0, w, h);

    // FINAL PASS — water reflection overlay (flipped + waved + faded + blurred)
    if (reflection()) {
      const placePct = Math.max(0, Math.min(100, reflectionY()));
      const yOrigin = Math.floor(h * (placePct / 100));
      const reflHeight = h - yOrigin;

      if (reflHeight > 0) {
        // create flipped copy (full height)
        const refl = document.createElement("canvas");
        refl.width = w;
        refl.height = h;
        const rctx = refl.getContext("2d")!;
        rctx.save();
        rctx.scale(1, -1);
        rctx.drawImage(base, 0, -h, w, h);
        rctx.restore();

        // wave-distort only the visible reflected band
        const temp = document.createElement("canvas");
        temp.width = w;
        temp.height = reflHeight;
        const tctx = temp.getContext("2d")!;

        const stripe = 2; // stripe height in px
        const amp = Math.max(0, reflectionWaves()) * 8; // max horizontal displacement
        const freq = 2 + reflectionWaves() * 0.5;
        const waveRng = proc.seededRandom(seed() + 9999);
        const phase = waveRng() * Math.PI * 2;

        for (let y = 0; y < reflHeight; y += stripe) {
          const attenuation = 1 - y / reflHeight; // stronger ripple near top of reflection band
          const shift = Math.sin((y / reflHeight) * Math.PI * freq + phase) * amp * attenuation;
          const shiftPx = Math.round(shift);
          // sample from the flipped canvas at the offset that mirrors around `yOrigin`
          // sourceY in the flipped canvas corresponds to base Y = yOrigin - y -> reflY = h - (yOrigin - y) = h - yOrigin + y
          const srcY = Math.max(0, Math.min(h - stripe, h - yOrigin + y));

          // wrap horizontally so the reflection remains seamless on the left/right edges
          let dx = shiftPx;
          if (Math.abs(dx) >= w) dx = dx % w;
          if (dx === 0) {
            tctx.drawImage(refl, 0, srcY, w, stripe, 0, y, w, stripe);
          } else if (dx > 0) {
            const leftW = w - dx;
            // right-shifted main chunk
            tctx.drawImage(refl, 0, srcY, leftW, stripe, dx, y, leftW, stripe);
            // wrapped-left chunk
            tctx.drawImage(refl, leftW, srcY, dx, stripe, 0, y, dx, stripe);
          } else {
            const adx = -dx;
            const leftW = w - adx;
            // left-shifted main chunk
            tctx.drawImage(refl, adx, srcY, leftW, stripe, 0, y, leftW, stripe);
            // wrapped-right chunk
            tctx.drawImage(refl, 0, srcY, adx, stripe, leftW, y, adx, stripe);
          }
        }

        // apply vertical alpha mask (fade-out) across the reflection band
        tctx.globalCompositeOperation = "destination-in";
        const mask = tctx.createLinearGradient(0, 0, 0, reflHeight);
        const alpha = Math.min(1, reflectionIntensity() / 100);
        mask.addColorStop(0, `rgba(0,0,0,${alpha})`);
        mask.addColorStop(0.35, `rgba(0,0,0,${alpha * 0.6})`);
        mask.addColorStop(1, "rgba(0,0,0,0)");
        tctx.fillStyle = mask;
        tctx.fillRect(0, 0, w, reflHeight);
        tctx.globalCompositeOperation = "source-over";

        // composite the reflection band onto the main canvas at yOrigin
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.filter = `blur(${reflectionBlur()}px) brightness(${reflectionBrightness()}%)`;
        ctx.drawImage(temp, 0, yOrigin, w, reflHeight);
        ctx.filter = "none";
        ctx.globalAlpha = 1;
        ctx.restore();
      }
    }

    setIsRendering(false);
  };

  createEffect(() => {
    zenith();
    horizon();
    midTop();
    midLow();
    stars();
    nebula();
    nebColor();
    nebIntensity();
    nebLayers();
    seed();
    reflection();
    reflectionIntensity();
    reflectionWaves();
    reflectionY();
    reflectionBlur();
    reflectionBrightness();
    resolution();
    void renderPipeline();
  });

  return (
    <div class="flex flex-col border m-4 bg-white font-mono">
      <ui-tool-header label="SKYBOX_GENERATOR" />
      <ui-image-canvas
        prop:displayWidth={"100%"}
        prop:displayHeight={"60vh"}
        ref={(el: any) => setActualCanvas(el?.canvas)}
      />
      <div class="flex gap-2 px-4 border-b items-end justify-end py-4">
        <div slot="actions" class="flex gap-2">
          <ui-button
            label="RANDOMIZE"
            onClick={() => {
              saveState();
              setSeed(Math.random() * 9999);
            }}
          />
          <ui-button label="UNDO" onClick={undo} disabled={history().length === 0} />
        </div>
      </div>

      <section class="grid grid-cols-1 md:grid-cols-3 divide-x divide-black border-b">
        <div class="p-4 flex flex-col gap-4">
          <span class="tool-header text-[11px] font-bold">01 // ATMOSPHERE</span>
          <div class="grid grid-cols-2 gap-2">
            <ui-color-picker
              label="ZENITH"
              value={zenith()}
              on:update={(e: any) => {
                saveState();
                setZenith(e.detail);
              }}
            />
            <ui-color-picker
              label="HORIZON"
              value={horizon()}
              on:update={(e: any) => {
                saveState();
                setHorizon(e.detail);
              }}
            />
            <ui-color-picker
              label="MID_T"
              value={midTop()}
              on:update={(e: any) => {
                saveState();
                setMidTop(e.detail);
              }}
            />
            <ui-color-picker
              label="MID_L"
              value={midLow()}
              on:update={(e: any) => {
                saveState();
                setMidLow(e.detail);
              }}
            />
          </div>
          <ui-checkbox
            label="REFLECTION"
            value={reflection()}
            on:update={(e: any) => setReflection(e.detail)}
          />
          <div class="grid grid-cols-2 w-full gap-4">
            <ui-slider
              label="REF_INTENSITY"
              value={reflectionIntensity()}
              min={0}
              max={100}
              on:update={(e: any) => setReflectionIntensity(parseInt(e.detail))}
            />
            <ui-slider
              label="WAVE_STRENGTH"
              value={reflectionWaves()}
              min={0}
              max={8}
              on:update={(e: any) => setReflectionWaves(parseInt(e.detail))}
            />
            <ui-slider
              label="REF_BLUR"
              value={reflectionBlur()}
              min={0}
              max={12}
              on:update={(e: any) => setReflectionBlur(parseInt(e.detail))}
            />
            <ui-slider
              label="REF_BRIGHTNESS"
              value={reflectionBrightness()}
              min={50}
              max={150}
              on:update={(e: any) => setReflectionBrightness(parseInt(e.detail))}
            />
            <ui-slider
              label="REF_HEIGHT"
              value={reflectionY()}
              min={0}
              max={100}
              on:update={(e: any) => setReflectionY(parseInt(e.detail))}
            />
          </div>
        </div>

        <div class="p-4 flex flex-col gap-4">
          <span class="tool-header text-[11px] font-bold">02 // NEBULA_STARS</span>
          <ui-slider
            label="STAR_COUNT"
            value={stars()}
            min={0}
            max={5000}
            on:update={(e: any) => setStars(parseInt(e.detail))}
          />
          <ui-checkbox
            label="NEBULA"
            value={nebula()}
            on:update={(e: any) => setNebula(e.detail)}
          />
          <ui-color-picker
            label="NEBULA_COLOR"
            value={nebColor()}
            on:update={(e: any) => setNebColor(e.detail)}
          />

          <ui-slider
            label="NEB_INTENSITY"
            value={nebIntensity()}
            on:update={(e: any) => setNebIntensity(parseInt(e.detail))}
          />
        </div>

        <div class="p-4 flex flex-col gap-4">
          <span class="tool-header text-[11px] font-bold">03 // OUTPUT</span>
          <div class="grid grid-cols-2 gap-2">
            <ui-button label="1024px" onClick={() => setResolution(1024)} />
            <ui-button label="2048px" onClick={() => setResolution(2048)} />
            <ui-button
              label="EXPORT_PNG"
              onClick={() => {
                const link = document.createElement("a");
                link.download = "skybox.png";
                link.href = actualCanvas()!.toDataURL();
                link.click();
              }}
            />
          </div>
        </div>
      </section>
      <footer class="p-4 text-[10px] opacity-50 italic">
        * Seam-aware equirectangular generation active. Procedural seed: {seed().toFixed(2)}
      </footer>
    </div>
  );
};

export default SkyboxGenerator;
