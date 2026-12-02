import { onCleanup } from 'solid-js';

export const IMAGE_HANDOFF_TARGETS: ReadonlyArray<{ id: string; name: string }> = [
  { id: 'texturepaint', name: 'Texture Paint' },
  { id: 'pixelit', name: 'Pixel It' },
  { id: 'normalmap', name: 'Normal Map Gen' },
  { id: 'channelpacker', name: 'Channel Packer (ORM)' },
  { id: 'spriteslicer', name: 'Sprite Slicer' },
  { id: 'imageprocessor', name: 'Image Processor' },
  { id: 'imageblend', name: 'Image Blend' },
  { id: 'overlayengine', name: 'Overlay Engine' },
  { id: 'bulkalpha', name: 'Bulk Alpha Threshold' },
  { id: 'tiletexture', name: 'Seamless Texture Tile' },
  { id: 'vramcrush', name: 'VRAM Crush' },
  { id: 'lutstudio', name: 'Color Grading (LUT)' },
  { id: 'paletteswapper', name: 'Palette Swapper' },
];

export interface IncomingImagePayload {
  targetToolId: string;
  image: HTMLImageElement;
  name: string;
}

type IncomingListener = (img: HTMLImageElement, name: string) => void;

let pendingPayload: IncomingImagePayload | null = null;
const listenersByTool = new Map<string, Set<IncomingListener>>();

export function sendImageToTool(
  targetToolId: string,
  image: HTMLImageElement,
  name: string,
): void {
  const activeListeners = listenersByTool.get(targetToolId);
  if (activeListeners && activeListeners.size > 0) {
    activeListeners.forEach((fn) => fn(image, name));
    pendingPayload = null;
    return;
  }
  pendingPayload = { targetToolId, image, name };
}

/**
 * Registers a handler for incoming images (via "Send To", viewport drop, or Ctrl+V paste).
 * Returns `true` if a pending image was already waiting for this tool on mount.
 */
export function useIncomingImage(toolId: string, onReceive: IncomingListener): boolean {
  let set = listenersByTool.get(toolId);
  if (!set) {
    set = new Set();
    listenersByTool.set(toolId, set);
  }
  set.add(onReceive);

  onCleanup(() => {
    const s = listenersByTool.get(toolId);
    if (s) {
      s.delete(onReceive);
      if (s.size === 0) listenersByTool.delete(toolId);
    }
  });

  if (pendingPayload && pendingPayload.targetToolId === toolId) {
    const { image, name } = pendingPayload;
    pendingPayload = null;
    onReceive(image, name);
    return true;
  }

  return false;
}

export function dataUrlToImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = dataUrl;
  });
}

export function blobToImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      if (!dataUrl) {
        reject(new Error('Empty image clipboard/file payload'));
        return;
      }
      void dataUrlToImage(dataUrl).then(resolve, reject);
    };
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read blob'));
    reader.readAsDataURL(blob);
  });
}
