// Polyfill / Mock HTMLCanvasElement 2D context for Vitest JSDOM environment

if (typeof window !== 'undefined' && typeof HTMLCanvasElement !== 'undefined') {
  function parseColor(col: string): [number, number, number, number] {
    col = (col || '').trim().toLowerCase();
    if (col === 'red') return [255, 0, 0, 255];
    if (col === 'blue') return [0, 0, 255, 255];
    if (col === 'green') return [0, 255, 0, 255];
    if (col === 'white') return [255, 255, 255, 255];
    if (col === 'black') return [0, 0, 0, 255];

    if (col.startsWith('#')) {
      const hex = col.slice(1);
      if (hex.length === 3) {
        return [
          parseInt(hex[0] + hex[0], 16) || 0,
          parseInt(hex[1] + hex[1], 16) || 0,
          parseInt(hex[2] + hex[2], 16) || 0,
          255,
        ];
      }
      if (hex.length === 6) {
        return [
          parseInt(hex.slice(0, 2), 16) || 0,
          parseInt(hex.slice(2, 4), 16) || 0,
          parseInt(hex.slice(4, 6), 16) || 0,
          255,
        ];
      }
    }

    const rgbMatch = col.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (rgbMatch) {
      return [
        parseInt(rgbMatch[1], 10),
        parseInt(rgbMatch[2], 10),
        parseInt(rgbMatch[3], 10),
        rgbMatch[4] !== undefined ? Math.round(parseFloat(rgbMatch[4]) * 255) : 255,
      ];
    }

    return [0, 0, 0, 255];
  }

  class MockImageData {
    width: number;
    height: number;
    data: Uint8ClampedArray;

    constructor(dataOrWidth: Uint8ClampedArray | number, widthOrHeight: number, height?: number) {
      if (dataOrWidth instanceof Uint8ClampedArray) {
        this.data = dataOrWidth;
        this.width = widthOrHeight;
        this.height = height || Math.floor(dataOrWidth.length / (widthOrHeight * 4));
      } else {
        this.width = dataOrWidth;
        this.height = widthOrHeight;
        this.data = new Uint8ClampedArray(this.width * this.height * 4);
      }
    }
  }

  try {
    if (typeof (globalThis as any).ImageData === 'undefined') {
      (globalThis as any).ImageData = MockImageData;
    } else {
      new (globalThis as any).ImageData(new Uint8ClampedArray(4), 1, 1);
    }
  } catch {
    (globalThis as any).ImageData = MockImageData;
  }

  class MockCanvasRenderingContext2D {
    canvas: HTMLCanvasElement;
    fillStyle: any = '#000000';
    strokeStyle: any = '#000000';
    filter: string = 'none';
    globalAlpha: number = 1.0;
    globalCompositeOperation: string = 'source-over';
    imageSmoothingEnabled: boolean = true;

    private _buffer: Uint8ClampedArray;
    private _bufW: number = 0;
    private _bufH: number = 0;

    constructor(canvas: HTMLCanvasElement) {
      this.canvas = canvas;
      this._bufW = Math.max(1, canvas.width || 300);
      this._bufH = Math.max(1, canvas.height || 150);
      this._buffer = new Uint8ClampedArray(this._bufW * this._bufH * 4);
    }

    private _ensureBuffer() {
      const cw = Math.max(1, this.canvas.width || 300);
      const ch = Math.max(1, this.canvas.height || 150);
      if (this._bufW !== cw || this._bufH !== ch) {
        const nextBuf = new Uint8ClampedArray(cw * ch * 4);
        const minW = Math.min(this._bufW, cw);
        const minH = Math.min(this._bufH, ch);
        for (let y = 0; y < minH; y++) {
          for (let x = 0; x < minW; x++) {
            const oldIdx = (y * this._bufW + x) * 4;
            const newIdx = (y * cw + x) * 4;
            nextBuf[newIdx] = this._buffer[oldIdx];
            nextBuf[newIdx + 1] = this._buffer[oldIdx + 1];
            nextBuf[newIdx + 2] = this._buffer[oldIdx + 2];
            nextBuf[newIdx + 3] = this._buffer[oldIdx + 3];
          }
        }
        this._buffer = nextBuf;
        this._bufW = cw;
        this._bufH = ch;
      }
    }

    fillRect(x: number, y: number, w: number, h: number) {
      this._ensureBuffer();
      const col = typeof this.fillStyle === 'string' ? parseColor(this.fillStyle) : [128, 128, 128, 255];
      const startX = Math.max(0, Math.floor(x));
      const startY = Math.max(0, Math.floor(y));
      const endX = Math.min(this._bufW, Math.floor(x + w));
      const endY = Math.min(this._bufH, Math.floor(y + h));

      for (let py = startY; py < endY; py++) {
        for (let px = startX; px < endX; px++) {
          const idx = (py * this._bufW + px) * 4;
          this._buffer[idx] = col[0];
          this._buffer[idx + 1] = col[1];
          this._buffer[idx + 2] = col[2];
          this._buffer[idx + 3] = col[3];
        }
      }
    }

    clearRect(x: number, y: number, w: number, h: number) {
      this._ensureBuffer();
      const startX = Math.max(0, Math.floor(x));
      const startY = Math.max(0, Math.floor(y));
      const endX = Math.min(this._bufW, Math.floor(x + w));
      const endY = Math.min(this._bufH, Math.floor(y + h));

      for (let py = startY; py < endY; py++) {
        for (let px = startX; px < endX; px++) {
          const idx = (py * this._bufW + px) * 4;
          this._buffer[idx] = 0;
          this._buffer[idx + 1] = 0;
          this._buffer[idx + 2] = 0;
          this._buffer[idx + 3] = 0;
        }
      }
    }

    getImageData(sx: number, sy: number, sw: number, sh: number) {
      this._ensureBuffer();
      const out = new Uint8ClampedArray(sw * sh * 4);
      for (let y = 0; y < sh; y++) {
        const srcY = sy + y;
        if (srcY < 0 || srcY >= this._bufH) continue;
        for (let x = 0; x < sw; x++) {
          const srcX = sx + x;
          if (srcX < 0 || srcX >= this._bufW) continue;
          const srcIdx = (srcY * this._bufW + srcX) * 4;
          const dstIdx = (y * sw + x) * 4;
          out[dstIdx] = this._buffer[srcIdx];
          out[dstIdx + 1] = this._buffer[srcIdx + 1];
          out[dstIdx + 2] = this._buffer[srcIdx + 2];
          out[dstIdx + 3] = this._buffer[srcIdx + 3];
        }
      }
      return new (globalThis as any).ImageData(out, sw, sh);
    }

    putImageData(imData: any, dx: number, dy: number) {
      this._ensureBuffer();
      const sw = imData.width;
      const sh = imData.height;
      const src = imData.data;

      for (let y = 0; y < sh; y++) {
        const dstY = dy + y;
        if (dstY < 0 || dstY >= this._bufH) continue;
        for (let x = 0; x < sw; x++) {
          const dstX = dx + x;
          if (dstX < 0 || dstX >= this._bufW) continue;
          const srcIdx = (y * sw + x) * 4;
          const dstIdx = (dstY * this._bufW + dstX) * 4;
          this._buffer[dstIdx] = src[srcIdx];
          this._buffer[dstIdx + 1] = src[srcIdx + 1];
          this._buffer[dstIdx + 2] = src[srcIdx + 2];
          this._buffer[dstIdx + 3] = src[srcIdx + 3];
        }
      }
    }

    createImageData(w: number, h: number) {
      return new (globalThis as any).ImageData(w, h);
    }

    drawImage(img: any, ...args: number[]) {
      this._ensureBuffer();
      if (img && img.getContext) {
        const sctx = img.getContext('2d');
        if (sctx && sctx._buffer) {
          const sBuf = sctx._buffer;
          const sw = sctx._bufW;
          const sh = sctx._bufH;
          let sx = 0, sy = 0, sWidth = sw, sHeight = sh;
          let dx = 0, dy = 0, dWidth = this._bufW, dHeight = this._bufH;

          if (args.length === 2) {
            dx = Math.floor(args[0]);
            dy = Math.floor(args[1]);
            dWidth = sw;
            dHeight = sh;
          } else if (args.length === 4) {
            dx = Math.floor(args[0]);
            dy = Math.floor(args[1]);
            dWidth = Math.floor(args[2]);
            dHeight = Math.floor(args[3]);
          } else if (args.length >= 8) {
            sx = Math.floor(args[0]);
            sy = Math.floor(args[1]);
            sWidth = Math.floor(args[2]);
            sHeight = Math.floor(args[3]);
            dx = Math.floor(args[4]);
            dy = Math.floor(args[5]);
            dWidth = Math.floor(args[6]);
            dHeight = Math.floor(args[7]);
          }

          for (let y = 0; y < dHeight; y++) {
            const dstY = dy + y;
            if (dstY < 0 || dstY >= this._bufH) continue;
            const srcY = Math.floor(sy + (dHeight > 0 ? (y / dHeight) * sHeight : 0));
            if (srcY < 0 || srcY >= sh) continue;

            for (let x = 0; x < dWidth; x++) {
              const dstX = dx + x;
              if (dstX < 0 || dstX >= this._bufW) continue;
              const srcX = Math.floor(sx + (dWidth > 0 ? (x / dWidth) * sWidth : 0));
              if (srcX < 0 || srcX >= sw) continue;

              const sIdx = (srcY * sw + srcX) * 4;
              const dIdx = (dstY * this._bufW + dstX) * 4;
              this._buffer[dIdx] = sBuf[sIdx];
              this._buffer[dIdx + 1] = sBuf[sIdx + 1];
              this._buffer[dIdx + 2] = sBuf[sIdx + 2];
              this._buffer[dIdx + 3] = sBuf[sIdx + 3];
            }
          }
        }
      }
    }

    createLinearGradient() {
      return { addColorStop: () => {} };
    }

    createRadialGradient() {
      return { addColorStop: () => {} };
    }

    createPattern() {
      return {};
    }

    beginPath() {}
    closePath() {}
    moveTo(_x: number, _y: number) {}
    lineTo(_x: number, _y: number) {}
    quadraticCurveTo(_cpx: number, _cpy: number, _x: number, _y: number) {}
    bezierCurveTo(_cp1x: number, _cp1y: number, _cp2x: number, _cp2y: number, _x: number, _y: number) {}
    rect(_x: number, _y: number, _w: number, _h: number) {}
    strokeRect(_x: number, _y: number, _w: number, _h: number) {}
    clip() {}
    fillText(_text: string, _x: number, _y: number) {}
    strokeText(_text: string, _x: number, _y: number) {}
    measureText(text: string) {
      return { width: text.length * 8 };
    }
    arc() {}
    fill() {}
    stroke() {}
    save() {}
    restore() {}
    scale() {}
    translate() {}
    rotate() {}
  }

  const contexts = new WeakMap<HTMLCanvasElement, MockCanvasRenderingContext2D>();

  (HTMLCanvasElement.prototype as any).getContext = function (type: string) {
    if (type === '2d') {
      let ctx = contexts.get(this);
      if (!ctx) {
        ctx = new MockCanvasRenderingContext2D(this);
        contexts.set(this, ctx);
      }
      return ctx;
    }
    return null;
  };

  (HTMLCanvasElement.prototype as any).toDataURL = function () {
    return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  };
}

// Polyfill Web Audio API in JSDOM environment
if (typeof window !== 'undefined') {
  if (typeof (window as any).AudioContext === 'undefined') {
    class MockAudioBuffer {
      numberOfChannels: number;
      length: number;
      sampleRate: number;
      duration: number;
      private _channels: Float32Array[];

      constructor(options: { numberOfChannels?: number; length: number; sampleRate: number }) {
        this.numberOfChannels = options.numberOfChannels || 1;
        this.length = options.length;
        this.sampleRate = options.sampleRate;
        this.duration = this.length / this.sampleRate;
        this._channels = Array.from(
          { length: this.numberOfChannels },
          () => new Float32Array(this.length),
        );
      }

      getChannelData(channel: number) {
        return this._channels[channel] || this._channels[0];
      }

      copyToChannel(source: Float32Array, channelNumber: number, startInChannel = 0) {
        const dest = this._channels[channelNumber];
        if (dest) {
          dest.set(source, startInChannel);
        }
      }
    }

    class MockAudioNode {
      connect(dest: any) {
        return dest;
      }
      disconnect() {}
    }

    class MockAudioBufferSourceNode extends MockAudioNode {
      buffer: any = null;
      loop = false;
      loopStart = 0;
      loopEnd = 0;
      onended: (() => void) | null = null;
      start() {}
      stop() {
        if (this.onended) this.onended();
      }
    }

    class MockAudioContext {
      state: 'running' | 'suspended' | 'closed' = 'running';
      sampleRate = 44100;
      destination = new MockAudioNode();

      createBuffer(channels: number, length: number, sampleRate: number) {
        return new MockAudioBuffer({ numberOfChannels: channels, length, sampleRate });
      }

      createBufferSource() {
        return new MockAudioBufferSourceNode();
      }

      createMediaStreamDestination() {
        return { stream: {} };
      }

      decodeAudioData(_arrayBuffer: ArrayBuffer) {
        return Promise.resolve(
          new MockAudioBuffer({ numberOfChannels: 2, length: 44100, sampleRate: 44100 }),
        );
      }

      resume() {
        return Promise.resolve();
      }
      close() {
        this.state = 'closed';
        return Promise.resolve();
      }
    }

    (window as any).AudioContext = MockAudioContext;
    (window as any).webkitAudioContext = MockAudioContext;
  }
}

if (typeof Blob !== 'undefined' && typeof Blob.prototype.arrayBuffer !== 'function') {
  Blob.prototype.arrayBuffer = function (): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(this);
    });
  };
}
