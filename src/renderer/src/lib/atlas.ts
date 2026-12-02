/**
 * Texture atlas & sprite sheet packing algorithms for Atlas Generator.
 */

export interface SpriteInput {
  id: string;
  name: string;
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

export interface PackedSprite {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  trimmed: boolean;
  sourceX: number;
  sourceY: number;
  sourceW: number;
  sourceH: number;
  origW: number;
  origH: number;
}

export interface AtlasPackResult {
  atlasWidth: number;
  atlasHeight: number;
  packedSprites: PackedSprite[];
  occupancyPercent: number;
  canvas: HTMLCanvasElement;
}

export interface AtlasOptions {
  padding: number;
  powerOfTwo: boolean;
  trimTransparency: boolean;
  extrude: number; // 0 or 1 px
  maxSize: number; // e.g. 2048
}

/**
 * Trims transparent borders from a canvas. Returns trimmed canvas and bounding box.
 */
export function trimCanvas(canvas: HTMLCanvasElement): {
  canvas: HTMLCanvasElement;
  sourceX: number;
  sourceY: number;
  sourceW: number;
  sourceH: number;
  origW: number;
  origH: number;
  isTrimmed: boolean;
} {
  const origW = canvas.width;
  const origH = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const imgData = ctx.getImageData(0, 0, origW, origH);
  const data = imgData.data;

  let minX = origW, minY = origH, maxX = -1, maxY = -1;

  for (let y = 0; y < origH; y++) {
    for (let x = 0; x < origW; x++) {
      const alpha = data[(y * origW + x) * 4 + 3];
      if (alpha > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // Fully transparent
  if (maxX === -1) {
    const empty = document.createElement('canvas');
    empty.width = 1;
    empty.height = 1;
    return {
      canvas: empty,
      sourceX: 0,
      sourceY: 0,
      sourceW: 1,
      sourceH: 1,
      origW,
      origH,
      isTrimmed: true,
    };
  }

  const trimW = maxX - minX + 1;
  const trimH = maxY - minY + 1;

  if (trimW === origW && trimH === origH) {
    return {
      canvas,
      sourceX: 0,
      sourceY: 0,
      sourceW: origW,
      sourceH: origH,
      origW,
      origH,
      isTrimmed: false,
    };
  }

  const trimmed = document.createElement('canvas');
  trimmed.width = trimW;
  trimmed.height = trimH;
  const tctx = trimmed.getContext('2d')!;
  tctx.drawImage(canvas, minX, minY, trimW, trimH, 0, 0, trimW, trimH);

  return {
    canvas: trimmed,
    sourceX: minX,
    sourceY: minY,
    sourceW: trimW,
    sourceH: trimH,
    origW,
    origH,
    isTrimmed: true,
  };
}

/**
 * Packs multiple sprites into an atlas using Shelf / Guillotine bin packing.
 */
export function packAtlas(
  sprites: SpriteInput[],
  options: AtlasOptions,
): AtlasPackResult {
  if (sprites.length === 0) {
    const emptyCanvas = document.createElement('canvas');
    emptyCanvas.width = 64;
    emptyCanvas.height = 64;
    return {
      atlasWidth: 64,
      atlasHeight: 64,
      packedSprites: [],
      occupancyPercent: 0,
      canvas: emptyCanvas,
    };
  }

  // Pre-process sprites (trimming)
  const prepared = sprites.map((s) => {
    if (options.trimTransparency) {
      const trimInfo = trimCanvas(s.canvas);
      return {
        name: s.name,
        canvas: trimInfo.canvas,
        w: trimInfo.sourceW,
        h: trimInfo.sourceH,
        sourceX: trimInfo.sourceX,
        sourceY: trimInfo.sourceY,
        sourceW: trimInfo.sourceW,
        sourceH: trimInfo.sourceH,
        origW: trimInfo.origW,
        origH: trimInfo.origH,
        trimmed: trimInfo.isTrimmed,
      };
    }
    return {
      name: s.name,
      canvas: s.canvas,
      w: s.width,
      h: s.height,
      sourceX: 0,
      sourceY: 0,
      sourceW: s.width,
      sourceH: s.height,
      origW: s.width,
      origH: s.height,
      trimmed: false,
    };
  });

  // Sort by height descending for optimal shelf packing
  prepared.sort((a, b) => b.h - a.h || b.w - a.w);

  // Determine starting atlas width
  const totalArea = prepared.reduce((sum, s) => sum + (s.w + options.padding) * (s.h + options.padding), 0);
  const maxItemDim = Math.max(...prepared.map((s) => Math.max(s.w, s.h) + options.padding * 2 + options.extrude * 2));
  let estDim = Math.max(128, maxItemDim, Math.round(Math.sqrt(totalArea * 1.3)));

  const nextPowerOfTwo = (v: number) => Math.pow(2, Math.ceil(Math.log2(v)));
  if (options.powerOfTwo) {
    estDim = nextPowerOfTwo(estDim);
  }

  estDim = Math.min(options.maxSize, Math.max(64, estDim));

  // Shelf packing loop (increase dimension if doesn't fit)
  let currentDim = estDim;
  let packed: PackedSprite[] = [];
  let success = false;

  for (let attempt = 0; attempt < 8; attempt++) {
    packed = [];
    let curX = options.padding;
    let curY = options.padding;
    let shelfHeight = 0;
    let failed = false;

    for (const item of prepared) {
      const extrudeOffset = options.extrude * 2;
      const itemW = item.w + extrudeOffset;
      const itemH = item.h + extrudeOffset;

      if (curX + itemW + options.padding > currentDim) {
        // Move to next shelf
        curX = options.padding;
        curY += shelfHeight + options.padding;
        shelfHeight = 0;
      }

      if (curY + itemH + options.padding > currentDim) {
        failed = true;
        break;
      }

      packed.push({
        name: item.name,
        x: curX + options.extrude,
        y: curY + options.extrude,
        w: item.w,
        h: item.h,
        trimmed: item.trimmed,
        sourceX: item.sourceX,
        sourceY: item.sourceY,
        sourceW: item.sourceW,
        sourceH: item.sourceH,
        origW: item.origW,
        origH: item.origH,
      });

      curX += itemW + options.padding;
      if (itemH > shelfHeight) shelfHeight = itemH;
    }

    if (!failed) {
      success = true;
      break;
    }

    currentDim = options.powerOfTwo ? currentDim * 2 : Math.round(currentDim * 1.5);
    if (currentDim > options.maxSize) break;
  }

  const atlasW = currentDim;
  const atlasH = currentDim;

  // Render to canvas
  const canvas = document.createElement('canvas');
  canvas.width = atlasW;
  canvas.height = atlasH;
  const ctx = canvas.getContext('2d')!;

  let usedArea = 0;

  for (let i = 0; i < packed.length; i++) {
    const p = packed[i];
    const src = prepared[i];

    // Optional 1px extrusion (draw 1px perimeter border)
    if (options.extrude > 0) {
      ctx.drawImage(src.canvas, p.x - 1, p.y, p.w, p.h);
      ctx.drawImage(src.canvas, p.x + 1, p.y, p.w, p.h);
      ctx.drawImage(src.canvas, p.x, p.y - 1, p.w, p.h);
      ctx.drawImage(src.canvas, p.x, p.y + 1, p.w, p.h);
    }

    ctx.drawImage(src.canvas, p.x, p.y, p.w, p.h);
    usedArea += p.w * p.h;
  }

  const occupancyPercent = Number(((usedArea / (atlasW * atlasH)) * 100).toFixed(1));

  return {
    atlasWidth: atlasW,
    atlasHeight: atlasH,
    packedSprites: packed,
    occupancyPercent,
    canvas,
  };
}

/**
 * Generates JSON coordinate map for game engines (Pixi / Godot / Phaser format).
 */
export function exportAtlasJson(
  packed: PackedSprite[],
  atlasWidth: number,
  atlasHeight: number,
  imageName = 'atlas.png',
): string {
  const frames: Record<string, unknown> = {};

  for (const s of packed) {
    frames[s.name] = {
      frame: { x: s.x, y: s.y, w: s.w, h: s.h },
      rotated: false,
      trimmed: s.trimmed,
      spriteSourceSize: { x: s.sourceX, y: s.sourceY, w: s.sourceW, h: s.sourceH },
      sourceSize: { w: s.origW, h: s.origH },
    };
  }

  const doc = {
    frames,
    meta: {
      app: 'Game Dev Grab Bag Tools Atlas Generator',
      version: '2.0.0',
      image: imageName,
      format: 'RGBA8888',
      size: { w: atlasWidth, h: atlasHeight },
      scale: 1,
    },
  };

  return JSON.stringify(doc, null, 2);
}

/**
 * Generates CSS spritesheet stylesheet.
 */
export function exportAtlasCss(
  packed: PackedSprite[],
  imageName = 'atlas.png',
): string {
  const lines: string[] = [];
  lines.push(`/* Generated with Game Dev Grab Bag Tools Atlas Generator */`);
  lines.push(`.sprite { display: inline-block; background-image: url('${imageName}'); background-repeat: no-repeat; }`);
  lines.push('');

  for (const s of packed) {
    const className = s.name.replace(/[^a-zA-Z0-9-_]/g, '_').toLowerCase();
    lines.push(
      `.sprite-${className} { width: ${s.w}px; height: ${s.h}px; background-position: -${s.x}px -${s.y}px; }`,
    );
  }

  return lines.join('\n');
}
