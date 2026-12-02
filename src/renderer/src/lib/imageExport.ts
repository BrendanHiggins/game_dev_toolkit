export type ImageExportFormat = 'png' | 'webp' | 'jpeg';

export function getExportMimeAndExtension(format: ImageExportFormat): {
  mime: string;
  ext: string;
} {
  switch (format) {
    case 'webp':
      return { mime: 'image/webp', ext: 'webp' };
    case 'jpeg':
      return { mime: 'image/jpeg', ext: 'jpg' };
    case 'png':
    default:
      return { mime: 'image/png', ext: 'png' };
  }
}

export function encodeCanvasDataUrl(
  canvas: HTMLCanvasElement,
  format: ImageExportFormat = 'png',
  quality = 92,
): { dataUrl: string; ext: string } {
  const { mime, ext } = getExportMimeAndExtension(format);
  const q = Math.max(0.1, Math.min(1, quality / 100));

  if (format === 'jpeg') {
    const opaque = document.createElement('canvas');
    opaque.width = canvas.width;
    opaque.height = canvas.height;
    const ctx = opaque.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, opaque.width, opaque.height);
      ctx.drawImage(canvas, 0, 0);
      return { dataUrl: opaque.toDataURL(mime, q), ext };
    }
  }

  return {
    dataUrl: format === 'png' ? canvas.toDataURL(mime) : canvas.toDataURL(mime, q),
    ext,
  };
}

export async function exportCanvasImage(
  canvas: HTMLCanvasElement,
  baseName: string,
  format: ImageExportFormat = 'png',
  quality = 92,
): Promise<{ saved: boolean; filePath?: string }> {
  const cleanBase = baseName.replace(/\.(png|webp|jpe?g)$/i, '') || 'export';
  const { dataUrl, ext } = encodeCanvasDataUrl(canvas, format, quality);
  const fileName = `${cleanBase}.${ext}`;

  if (window.api?.saveImage) {
    const res = await window.api.saveImage(dataUrl, fileName);
    return {
      saved: !res.canceled,
      filePath: res.filePath,
    };
  }

  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = fileName;
  a.click();
  return { saved: true, filePath: fileName };
}
