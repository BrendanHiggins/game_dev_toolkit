# Data Model: tiletexture seamless algorithm

Although the tool operates entirely in memory, the following conceptual
entities capture the state that drives generation and preview.

## Texture
Represents the generated image buffer that will be tiled or exported.

- **width**: number — pixel width of the canvas (equal to exportSize signal).
- **height**: number — pixel height (same as width).
- **pixels**: Uint8ClampedArray — raw RGBA data from `ctx.getImageData`.
- **dataUrl**: string — base64 PNG representation used for preview and export.

## SeamlessSettings
Configuration used by the algorithm.

- **overlap**: number (0‒50) — percentage of the canvas blended across seams.
- **mirror**: boolean — whether XY mirror symmetry is applied post‑seamless.

## Preview
A transient entity used solely for UI display.

- **zoom**: number — simulation scale (40‒300%) applied to the tiled
  background CSS.
- **style**: string — computed CSS text returned by `previewStyle()` effect.

No persistent storage or external contracts are involved.

