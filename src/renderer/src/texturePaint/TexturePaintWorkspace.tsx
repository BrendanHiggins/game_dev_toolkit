import { Component, For, Show, createEffect, createMemo, createSignal, onCleanup, onMount } from 'solid-js'
import {
  Brush,
  ClipboardCopy,
  Download,
  Eraser,
  FilePlus2,
  Grid3x3,
  Hand,
  ImagePlus,
  LassoSelect,
  Maximize2,
  PaintBucket,
  Pipette,
  Redo2,
  SquareDashed,
  Undo2,
  Wand2,
  ZoomIn,
  ZoomOut
} from 'lucide-solid'
import {
  IMAGE_HANDOFF_TARGETS,
  blobToImage,
  useIncomingImage
} from '../lib/assetHandoff'
import { WorkspaceSwitcher, type WorkspaceMode } from '../components/workstation/WorkspaceSwitcher'
import { parseAbrBuffer } from './lib/abrParser'
import {
  abrBrushesToTips,
  createBuiltinBrushes,
  createDefaultRandomizer,
  getBrushCursorPreview,
  resolveBrushDynamics,
  stampBrushDab,
  stampStrokeSegment,
  type ResolvedDabDynamics
} from './lib/brushEngine'
import { hexToRgba, rgbaToHex } from './lib/colorMath'
import { fillEntireLayer, floodFillLayer } from './lib/fillEngine'
import {
  captureSnapshot,
  clearLayerRegion,
  cloneLayer,
  compositeLayers,
  createLayer,
  renderLayerThumbnail,
  restoreSnapshot,
  type HistorySnapshot
} from './lib/layerEngine'
import {
  buildSelectionMaskCanvas,
  createEmptySelection,
  drawMarchingAnts,
  invertSelection,
  magicWandSelect,
  rectMarqueeSelect,
  selectAll,
  selectByColor
} from './lib/selectionEngine'
import { createBuiltinTextures, loadTextureFromDataUrl } from './lib/textureLibrary'
import {
  MAX_LAYERS,
  type BlendMode,
  type BrushSettings,
  type BrushTip,
  type FillSettings,
  type LayerItem,
  type SelectionOp,
  type SelectionSettings,
  type SelectionState,
  type TextureItem,
  type ToolId
} from './lib/types'
import { BrushLibraryPanel } from './components/BrushLibraryPanel'
import { BrushRandomizerPopover } from './components/BrushRandomizerPopover'
import { ColorTexturePanel } from './components/ColorTexturePanel'
import { LayersPanel } from './components/LayersPanel'
import { NewCanvasModal, type NewDocumentSourceImage } from './components/NewCanvasModal'
import { ToolOptionsBar } from './components/ToolOptionsBar'

const MAX_HISTORY = 30

const TOOLS: Array<{ id: ToolId; label: string; shortcut: string; icon: any }> = [
  { id: 'brush', label: 'Brush', shortcut: 'B', icon: Brush },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: Eraser },
  { id: 'fill', label: 'Fill / Bucket', shortcut: 'G', icon: PaintBucket },
  { id: 'eyedropper', label: 'Eyedropper', shortcut: 'I', icon: Pipette },
  { id: 'magicWand', label: 'Magic Select', shortcut: 'W', icon: Wand2 },
  { id: 'colorSelect', label: 'Select By Color', shortcut: 'C', icon: LassoSelect },
  { id: 'marquee', label: 'Rect Marquee', shortcut: 'M', icon: SquareDashed },
  { id: 'pan', label: 'Hand / Pan', shortcut: 'H', icon: Hand }
]

export interface TexturePaintWorkspaceProps {
  active: boolean
  onSwitchMode: (mode: WorkspaceMode) => void
  onSendToToolbox: (compositeCanvas: HTMLCanvasElement, targetToolId: string) => void
}

export const TexturePaintWorkspace: Component<TexturePaintWorkspaceProps> = (props) => {
  // Document dimensions
  const [docWidth, setDocWidth] = createSignal(512)
  const [docHeight, setDocHeight] = createSignal(512)

  // Layers (bottom -> top, capped at MAX_LAYERS = 10)
  const initialLayer = createLayer(512, 512, 'Background', '#ffffff')
  const initialPaintLayer = createLayer(512, 512, 'Layer 1')
  const [layers, setLayers] = createSignal<LayerItem[]>([initialLayer, initialPaintLayer])
  const [activeLayerId, setActiveLayerId] = createSignal<string>(initialPaintLayer.id)

  // History
  const [undoStack, setUndoStack] = createSignal<HistorySnapshot[]>([])
  const [redoStack, setRedoStack] = createSignal<HistorySnapshot[]>([])

  // Tools & Colors
  const [activeTool, setActiveTool] = createSignal<ToolId>('brush')
  const [fgHex, setFgHex] = createSignal('#0e70c0')
  const [bgHex, setBgHex] = createSignal('#ffffff')
  const [recentColors, setRecentColors] = createSignal<string[]>(['#0e70c0', '#ff004d', '#ffa300', '#00e436'])
  const [eyedropperSampleAll, setEyedropperSampleAll] = createSignal(true)

  // Brush Library
  const builtinBrushes = createBuiltinBrushes()
  const [brushes, setBrushes] = createSignal<BrushTip[]>(builtinBrushes)
  const [activeBrushId, setActiveBrushId] = createSignal<string>(builtinBrushes[0].id)
  const [brushSettings, setBrushSettings] = createSignal<BrushSettings>({
    size: 24,
    opacity: 100,
    flow: 100,
    hardness: 70,
    spacing: 12,
    angle: 0,
    angleJitter: 0,
    sizeJitter: 0,
    scatter: 0,
    paintSource: 'color',
    textureScale: 100,
    randomizer: createDefaultRandomizer()
  })
  const [randomizerOpen, setRandomizerOpen] = createSignal(false)

  // Texture Library
  const builtinTextures = createBuiltinTextures()
  const [textures, setTextures] = createSignal<TextureItem[]>(builtinTextures)
  const [activeTextureId, setActiveTextureId] = createSignal<string>(builtinTextures[0].id)

  // Fill & Selection settings
  const [fillSettings, setFillSettings] = createSignal<FillSettings>({
    scope: 'contiguous',
    tolerance: 12,
    metric: 'deltaE',
    paintSource: 'color',
    sampleAllLayers: false
  })

  const [selectionSettings, setSelectionSettings] = createSignal<SelectionSettings>({
    tolerance: 10,
    metric: 'deltaE',
    op: 'replace',
    sampleAllLayers: false,
    antiAlias: false
  })

  const [selection, setSelection] = createSignal<SelectionState>(createEmptySelection(512, 512))

  // Viewport transform & overlays
  const [zoom, setZoom] = createSignal(1)
  const [panX, setPanX] = createSignal(0)
  const [panY, setPanY] = createSignal(0)
  const [showPixelGrid, setShowPixelGrid] = createSignal(true)
  const [spacePressed, setSpacePressed] = createSignal(false)
  const [cursorDoc, setCursorDoc] = createSignal<{ x: number; y: number } | null>(null)
  const [marqueeDrag, setMarqueeDrag] = createSignal<{
    x0: number
    y0: number
    x1: number
    y1: number
  } | null>(null)
  const [isNewModalOpen, setIsNewModalOpen] = createSignal(false)
  const [sendMenuOpen, setSendMenuOpen] = createSignal(false)
  const [toast, setToast] = createSignal<string | null>(null)
  let hasCanvasActivity = false
  let didInitialFit = false

  let toastTimer: number | undefined
  const showToast = (msg: string) => {
    setToast(msg)
    if (toastTimer) window.clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => setToast(null), 2800)
  }

  // DOM Refs
  let viewportRef: HTMLDivElement | undefined
  let compositeCanvasRef: HTMLCanvasElement | undefined
  let antsCanvasRef: HTMLCanvasElement | undefined

  // Derived helpers
  const activeLayer = createMemo(() => layers().find((l) => l.id === activeLayerId()))
  const activeBrush = createMemo(
    () => brushes().find((b) => b.id === activeBrushId()) ?? brushes()[0]
  )
  const activeTexture = createMemo(
    () => textures().find((t) => t.id === activeTextureId()) ?? textures()[0] ?? null
  )

  const recordRecentColor = (hex: string) => {
    const low = hex.toLowerCase()
    setRecentColors((prev) => [low, ...prev.filter((c) => c.toLowerCase() !== low)].slice(0, 12))
  }

  // Composite all layers to the visible canvas
  const redrawComposite = () => {
    if (!compositeCanvasRef) return
    if (compositeCanvasRef.width !== docWidth() || compositeCanvasRef.height !== docHeight()) {
      compositeCanvasRef.width = docWidth()
      compositeCanvasRef.height = docHeight()
    }
    compositeLayers(layers(), compositeCanvasRef)
  }

  createEffect(() => {
    layers()
    docWidth()
    docHeight()
    redrawComposite()
  })

  // Cached selection mask canvas for fast brush clipping
  const selectionMaskCanvas = createMemo(() => buildSelectionMaskCanvas(selection()))

  // Animated marching ants loop (only runs when selection is active and workspace visible!)
  createEffect(() => {
    const sel = selection()
    const isActive = props.active
    if (!antsCanvasRef) return
    antsCanvasRef.width = sel.width
    antsCanvasRef.height = sel.height
    const ctx = antsCanvasRef.getContext('2d')!

    if (!isActive || !sel.mask || sel.selectedCount === 0) {
      ctx.clearRect(0, 0, sel.width, sel.height)
      return
    }

    let rafId = 0
    let phase = 0
    let lastTime = 0

    const tick = (time: number) => {
      if (time - lastTime >= 90) {
        lastTime = time
        phase = (phase + 1) % 8
        drawMarchingAnts(ctx, sel, phase)
      }
      rafId = requestAnimationFrame(tick)
    }
    drawMarchingAnts(ctx, sel, 0)
    rafId = requestAnimationFrame(tick)

    onCleanup(() => cancelAnimationFrame(rafId))
  })

  // History helpers
  const pushHistory = (label: string) => {
    hasCanvasActivity = true
    const snap = captureSnapshot(layers(), activeLayerId(), label)
    setUndoStack((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snap])
    setRedoStack([])
  }

  const handleUndo = () => {
    const stack = undoStack()
    if (stack.length === 0) return
    const current = captureSnapshot(layers(), activeLayerId(), 'Redo State')
    const target = stack[stack.length - 1]
    setUndoStack(stack.slice(0, -1))
    setRedoStack((prev) => [...prev.slice(-(MAX_HISTORY - 1)), current])
    const restored = restoreSnapshot(target)
    setLayers(restored)
    setActiveLayerId(target.activeLayerId)
    showToast(`Undo: ${target.label}`)
  }

  const handleRedo = () => {
    const stack = redoStack()
    if (stack.length === 0) return
    const current = captureSnapshot(layers(), activeLayerId(), 'Undo State')
    const target = stack[stack.length - 1]
    setRedoStack(stack.slice(0, -1))
    setUndoStack((prev) => [...prev.slice(-(MAX_HISTORY - 1)), current])
    const restored = restoreSnapshot(target)
    setLayers(restored)
    setActiveLayerId(target.activeLayerId)
    showToast('Redo')
  }

  const refreshActiveLayerThumbnail = () => {
    const id = activeLayerId()
    setLayers((prev) =>
      prev.map((l) => (l.id === id ? { ...l, thumbnailUrl: renderLayerThumbnail(l.canvas) } : l))
    )
  }

  // Fit canvas nicely into viewport
  const fitToView = () => {
    if (!viewportRef) return
    const rect = viewportRef.getBoundingClientRect()
    const pad = 48
    const scale = Math.min(
      (rect.width - pad) / docWidth(),
      (rect.height - pad) / docHeight(),
      4
    )
    setZoom(Math.max(0.1, Number(scale.toFixed(2))))
    setPanX(0)
    setPanY(0)
  }

  // New Document
  const handleCreateDocument = (
    w: number,
    h: number,
    fillBg: 'transparent' | 'white' | 'dark',
    sourceImage?: NewDocumentSourceImage
  ) => {
    hasCanvasActivity = true
    setDocWidth(w)
    setDocHeight(h)
    const bgColor = fillBg === 'white' ? '#ffffff' : fillBg === 'dark' ? '#1e2024' : undefined

    let initial: LayerItem[]
    if (sourceImage) {
      const baseName = sourceImage.fileName.replace(/\.[^.]+$/, '') || 'Background'
      const imgLayer = createLayer(w, h, baseName, bgColor)
      const ctx = imgLayer.canvas.getContext('2d')!
      ctx.drawImage(sourceImage.image, 0, 0, w, h)
      imgLayer.thumbnailUrl = renderLayerThumbnail(imgLayer.canvas)
      initial = [imgLayer, createLayer(w, h, 'Layer 1')]
    } else {
      const l0 = createLayer(w, h, fillBg === 'transparent' ? 'Layer 1' : 'Background', bgColor)
      initial = fillBg === 'transparent' ? [l0] : [l0, createLayer(w, h, 'Layer 1')]
    }

    setLayers(initial)
    setActiveLayerId(initial[initial.length - 1].id)
    setSelection(createEmptySelection(w, h))
    setUndoStack([])
    setRedoStack([])
    requestAnimationFrame(() => fitToView())
    showToast(
      sourceImage
        ? `Created ${w}×${h} document from "${sourceImage.fileName}"`
        : `Created ${w}×${h} document`
    )
  }

  // Layer Management (capped at MAX_LAYERS = 10)
  const handleAddLayer = () => {
    if (layers().length >= MAX_LAYERS) {
      showToast(`Maximum ${MAX_LAYERS} layers reached`)
      return
    }
    pushHistory('New Layer')
    const nl = createLayer(docWidth(), docHeight(), `Layer ${layers().length + 1}`)
    const idx = layers().findIndex((l) => l.id === activeLayerId())
    const next = [...layers()]
    next.splice(idx >= 0 ? idx + 1 : next.length, 0, nl)
    setLayers(next)
    setActiveLayerId(nl.id)
  }

  const handleDuplicateLayer = () => {
    if (layers().length >= MAX_LAYERS) {
      showToast(`Maximum ${MAX_LAYERS} layers reached`)
      return
    }
    const cur = activeLayer()
    if (!cur) return
    pushHistory('Duplicate Layer')
    const dup = cloneLayer(cur)
    const idx = layers().findIndex((l) => l.id === cur.id)
    const next = [...layers()]
    next.splice(idx + 1, 0, dup)
    setLayers(next)
    setActiveLayerId(dup.id)
  }

  const handleDeleteLayer = (id: string) => {
    if (layers().length <= 1) return
    pushHistory('Delete Layer')
    const idx = layers().findIndex((l) => l.id === id)
    const next = layers().filter((l) => l.id !== id)
    setLayers(next)
    if (activeLayerId() === id) {
      const fallback = next[Math.max(0, idx - 1)] ?? next[0]
      setActiveLayerId(fallback.id)
    }
  }

  const handleMergeDown = () => {
    const idx = layers().findIndex((l) => l.id === activeLayerId())
    if (idx <= 0) return
    pushHistory('Merge Down')
    const top = layers()[idx]
    const bottom = layers()[idx - 1]
    const bctx = bottom.canvas.getContext('2d')!
    bctx.save()
    bctx.globalAlpha = top.opacity / 100
    bctx.globalCompositeOperation = top.blendMode as GlobalCompositeOperation
    bctx.drawImage(top.canvas, 0, 0)
    bctx.restore()

    const updatedBottom: LayerItem = {
      ...bottom,
      thumbnailUrl: renderLayerThumbnail(bottom.canvas)
    }
    const next = [...layers()]
    next.splice(idx - 1, 2, updatedBottom)
    setLayers(next)
    setActiveLayerId(updatedBottom.id)
    showToast(`Merged "${top.name}" into "${bottom.name}"`)
  }

  const handleReorderLayer = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return
    pushHistory('Reorder Layers')
    const next = [...layers()]
    const [moved] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, moved)
    setLayers(next)
  }

  const handleClearLayerOrSelection = () => {
    const cur = activeLayer()
    if (!cur || cur.locked) {
      if (cur?.locked) showToast('Layer is locked')
      return
    }
    pushHistory(selection().mask ? 'Clear Selection' : 'Clear Layer')
    clearLayerRegion(cur.canvas, selection())
    refreshActiveLayerThumbnail()
    redrawComposite()
  }

  const handleFillEntireLayer = () => {
    const cur = activeLayer()
    if (!cur || cur.locked) {
      if (cur?.locked) showToast('Layer is locked')
      return
    }
    pushHistory(selection().mask ? 'Fill Selection' : 'Fill Layer')
    const rgba = hexToRgba(fgHex(), 255)
    fillEntireLayer(
      cur.canvas,
      rgba,
      activeTexture(),
      brushSettings().textureScale,
      fillSettings().paintSource,
      selection()
    )
    refreshActiveLayerThumbnail()
    redrawComposite()
    showToast(selection().mask ? 'Filled selection' : `Filled "${cur.name}"`)
  }

  // Load .ABR files via Electron IPC or File Drop
  const importAbrBytes = (bytes: Uint8Array, fileName: string) => {
    const result = parseAbrBuffer(bytes, fileName)
    if (result.brushes.length === 0) {
      showToast(result.warnings[0] || `No brushes decoded from ${fileName}`)
      return
    }
    const packName = fileName.replace(/\.abr$/i, '')
    const tips = abrBrushesToTips(result.brushes, packName)
    setBrushes((prev) => [...prev, ...tips])
    setActiveBrushId(tips[0].id)
    showToast(`Loaded ${tips.length} brushes from "${fileName}" (v${result.version})`)
  }

  const handleLoadAbr = async () => {
    if (window.api?.openAbr) {
      const res = await window.api.openAbr()
      if (res.canceled || res.files.length === 0) return
      for (const f of res.files) {
        const bytes = f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data)
        importAbrBytes(bytes, f.fileName)
      }
      return
    }
    // Fallback file input if running in browser preview
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.abr'
    input.multiple = true
    input.onchange = async () => {
      if (!input.files) return
      for (const file of Array.from(input.files)) {
        const buf = await file.arrayBuffer()
        importAbrBytes(new Uint8Array(buf), file.name)
      }
    }
    input.click()
  }

  const handleImportTexture = async () => {
    if (window.api?.openImage) {
      const res = await window.api.openImage()
      if (res.canceled || !res.dataUrl) return
      const tex = await loadTextureFromDataUrl(res.dataUrl, res.fileName ?? 'Texture')
      setTextures((prev) => [tex, ...prev])
      setActiveTextureId(tex.id)
      setBrushSettings((s) => ({ ...s, paintSource: 'texture' }))
      showToast(`Added texture "${tex.name}"`)
      return
    }
  }

  const handleImportImageAsLayer = async () => {
    if (layers().length >= MAX_LAYERS) {
      showToast(`Maximum ${MAX_LAYERS} layers reached`)
      return
    }
    if (!window.api?.openImage) return
    const res = await window.api.openImage()
    if (res.canceled || !res.dataUrl) return
    const img = new Image()
    img.onload = () => {
      pushHistory('Import Image Layer')
      const nl = createLayer(
        docWidth(),
        docHeight(),
        (res.fileName ?? 'Image').replace(/\.[^.]+$/, '')
      )
      const ctx = nl.canvas.getContext('2d')!
      // Center-fit image onto canvas
      const scale = Math.min(docWidth() / img.width, docHeight() / img.height, 1)
      const dw = img.width * scale
      const dh = img.height * scale
      ctx.drawImage(img, (docWidth() - dw) / 2, (docHeight() - dh) / 2, dw, dh)
      nl.thumbnailUrl = renderLayerThumbnail(nl.canvas)
      setLayers((prev) => [...prev, nl])
      setActiveLayerId(nl.id)
      showToast(`Imported "${nl.name}" as layer`)
    }
    img.src = res.dataUrl
  }

  const handleExportImage = async () => {
    if (!compositeCanvasRef) return
    redrawComposite()
    const dataUrl = compositeCanvasRef.toDataURL('image/png')
    if (window.api?.saveImage) {
      const res = await window.api.saveImage(dataUrl, 'texture-paint-export.png')
      if (!res.canceled && !res.error) {
        showToast(`Exported to ${res.filePath}`)
      }
    }
  }

  const handleCopyComposite = async () => {
    if (!compositeCanvasRef) return
    redrawComposite()
    const dataUrl = compositeCanvasRef.toDataURL('image/png')
    if (window.api?.copyImageToClipboard) {
      const ok = await window.api.copyImageToClipboard(dataUrl)
      showToast(ok ? 'Copied composite image to clipboard' : 'Clipboard copy failed')
    }
  }

  // Helper to get sample ImageData (active layer or merged composite)
  const getSampleImageData = (sampleAll: boolean): ImageData | null => {
    if (sampleAll && compositeCanvasRef) {
      redrawComposite()
      return compositeCanvasRef.getContext('2d')!.getImageData(0, 0, docWidth(), docHeight())
    }
    const cur = activeLayer()
    if (!cur) return null
    return cur.canvas.getContext('2d')!.getImageData(0, 0, docWidth(), docHeight())
  }

  const handleSelectByForegroundColor = () => {
    const imgData = getSampleImageData(selectionSettings().sampleAllLayers)
    if (!imgData) return
    const target = hexToRgba(fgHex(), 255)
    const next = selectByColor(imgData, target, selectionSettings(), selection())
    setSelection(next)
    showToast(`Selected ${next.selectedCount.toLocaleString()} px matching ${fgHex().toUpperCase()}`)
  }

  // Pointer interaction state
  let isDrawing = false
  let isPanning = false
  let lastDocPos = { x: 0, y: 0 }
  let lastScreenPos = { x: 0, y: 0 }
  let strokeCarry = 0
  let activeStrokeDynamics: ResolvedDabDynamics | null = null

  const clientToDoc = (clientX: number, clientY: number): { x: number; y: number } => {
    if (!compositeCanvasRef) return { x: 0, y: 0 }
    const rect = compositeCanvasRef.getBoundingClientRect()
    const x = ((clientX - rect.left) / rect.width) * docWidth()
    const y = ((clientY - rect.top) / rect.height) * docHeight()
    return { x, y }
  }

  const effectiveSelectionOp = (e: PointerEvent): SelectionOp => {
    if (e.shiftKey && e.altKey) return 'intersect'
    if (e.shiftKey) return 'add'
    if (e.altKey) return 'subtract'
    return selectionSettings().op
  }

  const handleViewportPointerDown = (e: PointerEvent) => {
    if (!viewportRef) return
    viewportRef.setPointerCapture(e.pointerId)

    // Panning via Middle Mouse, Hand Tool, or Spacebar
    if (e.button === 1 || activeTool() === 'pan' || spacePressed()) {
      isPanning = true
      lastScreenPos = { x: e.clientX, y: e.clientY }
      return
    }

    if (e.button !== 0) return

    const pos = clientToDoc(e.clientX, e.clientY)
    const tool = activeTool()

    // Eyedropper
    if (tool === 'eyedropper') {
      const imgData = getSampleImageData(eyedropperSampleAll())
      if (!imgData) return
      const px = Math.floor(pos.x)
      const py = Math.floor(pos.y)
      if (px < 0 || py < 0 || px >= docWidth() || py >= docHeight()) return
      const idx = (py * docWidth() + px) * 4
      const hex = rgbaToHex(imgData.data[idx], imgData.data[idx + 1], imgData.data[idx + 2])
      if (e.altKey) {
        setBgHex(hex)
        showToast(`Background: ${hex.toUpperCase()}`)
      } else {
        setFgHex(hex)
        recordRecentColor(hex)
        showToast(`Picked: ${hex.toUpperCase()}`)
      }
      return
    }

    // Magic Wand
    if (tool === 'magicWand') {
      const imgData = getSampleImageData(selectionSettings().sampleAllLayers)
      if (!imgData) return
      const op = effectiveSelectionOp(e)
      const next = magicWandSelect(
        imgData,
        pos.x,
        pos.y,
        { ...selectionSettings(), op },
        selection()
      )
      setSelection(next)
      showToast(`Magic Select: ${next.selectedCount.toLocaleString()} px`)
      return
    }

    // Select By Color (click canvas pixel)
    if (tool === 'colorSelect') {
      const imgData = getSampleImageData(selectionSettings().sampleAllLayers)
      if (!imgData) return
      const px = Math.floor(pos.x)
      const py = Math.floor(pos.y)
      if (px < 0 || py < 0 || px >= docWidth() || py >= docHeight()) return
      const idx = (py * docWidth() + px) * 4
      const target = {
        r: imgData.data[idx],
        g: imgData.data[idx + 1],
        b: imgData.data[idx + 2],
        a: imgData.data[idx + 3]
      }
      const op = effectiveSelectionOp(e)
      const next = selectByColor(imgData, target, { ...selectionSettings(), op }, selection())
      setSelection(next)
      showToast(
        `Color Select (${selectionSettings().tolerance}% ${selectionSettings().metric}): ${next.selectedCount.toLocaleString()} px`
      )
      return
    }

    // Marquee
    if (tool === 'marquee') {
      setMarqueeDrag({ x0: pos.x, y0: pos.y, x1: pos.x, y1: pos.y })
      return
    }

    // Fill Tool
    if (tool === 'fill') {
      const cur = activeLayer()
      if (!cur || cur.locked) {
        if (cur?.locked) showToast('Active layer is locked')
        return
      }
      const fs = fillSettings()
      if (fs.scope === 'layer') {
        handleFillEntireLayer()
        return
      }
      const sample = getSampleImageData(fs.sampleAllLayers)
      if (!sample) return
      pushHistory('Flood Fill')
      floodFillLayer(
        cur.canvas,
        sample,
        pos.x,
        pos.y,
        hexToRgba(fgHex(), 255),
        activeTexture(),
        brushSettings().textureScale,
        fs,
        selection()
      )
      refreshActiveLayerThumbnail()
      redrawComposite()
      return
    }

    // Brush / Eraser
    if (tool === 'brush' || tool === 'eraser') {
      const cur = activeLayer()
      if (!cur || cur.locked) {
        if (cur?.locked) showToast('Active layer is locked')
        return
      }
      if (!cur.visible) {
        showToast('Active layer is hidden')
        return
      }
      pushHistory(tool === 'brush' ? 'Brush Stroke' : 'Erase')
      isDrawing = true
      lastDocPos = pos
      strokeCarry = 0
      const bs = brushSettings()
      activeStrokeDynamics =
        bs.randomizer.enabled && bs.randomizer.trigger === 'stroke'
          ? resolveBrushDynamics(bs)
          : null
      const color = hexToRgba(fgHex(), 255)
      if (tool === 'brush') recordRecentColor(fgHex())

      stampBrushDab({
        targetCtx: cur.canvas.getContext('2d')!,
        x: pos.x,
        y: pos.y,
        brush: activeBrush(),
        settings: bs,
        color,
        texture: activeTexture(),
        isEraser: tool === 'eraser',
        selectionMaskCanvas: selectionMaskCanvas(),
        strokeDynamics: activeStrokeDynamics
      })
      redrawComposite()
    }
  }

  const handleViewportPointerMove = (e: PointerEvent) => {
    const pos = clientToDoc(e.clientX, e.clientY)
    setCursorDoc(pos)

    if (isPanning) {
      const dx = e.clientX - lastScreenPos.x
      const dy = e.clientY - lastScreenPos.y
      lastScreenPos = { x: e.clientX, y: e.clientY }
      setPanX((p) => p + dx)
      setPanY((p) => p + dy)
      return
    }

    const mq = marqueeDrag()
    if (mq) {
      setMarqueeDrag({ ...mq, x1: pos.x, y1: pos.y })
      return
    }

    if (isDrawing) {
      const cur = activeLayer()
      if (!cur) return
      const tool = activeTool()
      strokeCarry = stampStrokeSegment(
        lastDocPos.x,
        lastDocPos.y,
        pos.x,
        pos.y,
        strokeCarry,
        {
          targetCtx: cur.canvas.getContext('2d')!,
          brush: activeBrush(),
          settings: brushSettings(),
          color: hexToRgba(fgHex(), 255),
          texture: activeTexture(),
          isEraser: tool === 'eraser',
          selectionMaskCanvas: selectionMaskCanvas(),
          strokeDynamics: activeStrokeDynamics
        }
      )
      lastDocPos = pos
      redrawComposite()
    }
  }

  const handleViewportPointerUp = (e: PointerEvent) => {
    if (isPanning) {
      isPanning = false
      return
    }

    const mq = marqueeDrag()
    if (mq) {
      setMarqueeDrag(null)
      const op = effectiveSelectionOp(e)
      const next = rectMarqueeSelect(
        docWidth(),
        docHeight(),
        mq.x0,
        mq.y0,
        mq.x1,
        mq.y1,
        op,
        selection()
      )
      setSelection(next)
      return
    }

    if (isDrawing) {
      isDrawing = false
      refreshActiveLayerThumbnail()
    }
  }

  const handleWheel = (e: WheelEvent) => {
    e.preventDefault()
    const oldZoom = zoom()
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15
    const nextZoom = Math.max(0.1, Math.min(32, Number((oldZoom * factor).toFixed(3))))
    if (nextZoom === oldZoom) return

    if (viewportRef) {
      const rect = viewportRef.getBoundingClientRect()
      const mx = e.clientX - rect.left - rect.width / 2
      const my = e.clientY - rect.top - rect.height / 2
      const ratio = nextZoom / oldZoom
      setPanX((px) => mx - (mx - px) * ratio)
      setPanY((py) => my - (my - py) * ratio)
    }

    setZoom(nextZoom)
  }

  // Drag & Drop .abr or image files directly onto the app window
  const handleWindowDrop = async (e: DragEvent) => {
    e.preventDefault()
    const files = e.dataTransfer?.files
    if (!files || files.length === 0) return

    for (const file of Array.from(files)) {
      if (file.name.toLowerCase().endsWith('.abr')) {
        const buf = await file.arrayBuffer()
        importAbrBytes(new Uint8Array(buf), file.name)
      } else if (/\.(png|jpe?g|webp|bmp)$/i.test(file.name)) {
        if (layers().length >= MAX_LAYERS) {
          showToast(`Maximum ${MAX_LAYERS} layers reached`)
          continue
        }
        const reader = new FileReader()
        reader.onload = () => {
          const dataUrl = reader.result as string
          const img = new Image()
          img.onload = () => {
            pushHistory('Drop Image Layer')
            const nl = createLayer(
              docWidth(),
              docHeight(),
              file.name.replace(/\.[^.]+$/, '')
            )
            const ctx = nl.canvas.getContext('2d')!
            const scale = Math.min(docWidth() / img.width, docHeight() / img.height, 1)
            const dw = img.width * scale
            const dh = img.height * scale
            ctx.drawImage(img, (docWidth() - dw) / 2, (docHeight() - dh) / 2, dw, dh)
            nl.thumbnailUrl = renderLayerThumbnail(nl.canvas)
            setLayers((prev) => [...prev, nl])
            setActiveLayerId(nl.id)
            showToast(`Dropped "${nl.name}" as layer`)
          }
          img.src = dataUrl
        }
        reader.readAsDataURL(file)
      }
    }
  }

  // Keyboard shortcuts, paste, and activation lifecycle
  createEffect(() => {
    if (!props.active) {
      setSpacePressed(false)
      setSendMenuOpen(false)
      return
    }
    if (!didInitialFit) {
      didInitialFit = true
      requestAnimationFrame(() => fitToView())
    }
    useIncomingImage('texturepaint', (img, fileName) => {
      const w = img.naturalWidth || img.width || 512
      const h = img.naturalHeight || img.height || 512
      const baseName = fileName.replace(/\.[^.]+$/, '') || 'Toolbox Asset'

      if (!hasCanvasActivity) {
        hasCanvasActivity = true
        setDocWidth(w)
        setDocHeight(h)
        const baseLayer = createLayer(w, h, baseName)
        baseLayer.canvas.getContext('2d')!.drawImage(img, 0, 0, w, h)
        baseLayer.thumbnailUrl = renderLayerThumbnail(baseLayer.canvas)
        const paintLayer = createLayer(w, h, 'Layer 1')
        setLayers([baseLayer, paintLayer])
        setActiveLayerId(paintLayer.id)
        setSelection(createEmptySelection(w, h))
        setUndoStack([])
        setRedoStack([])
        requestAnimationFrame(() => fitToView())
        showToast(`Loaded "${fileName}" (${w}×${h})`)
      } else {
        if (layers().length >= MAX_LAYERS) {
          showToast(`Maximum ${MAX_LAYERS} layers reached`)
          return
        }
        pushHistory('Receive from Toolbox')
        const nl = createLayer(docWidth(), docHeight(), baseName)
        const ctx = nl.canvas.getContext('2d')!
        const scale = Math.min(docWidth() / w, docHeight() / h, 1)
        const dw = w * scale
        const dh = h * scale
        ctx.drawImage(img, (docWidth() - dw) / 2, (docHeight() - dh) / 2, dw, dh)
        nl.thumbnailUrl = renderLayerThumbnail(nl.canvas)
        setLayers((prev) => [...prev, nl])
        setActiveLayerId(nl.id)
        showToast(`Added "${baseName}" as new layer`)
      }
    })
  })

  onMount(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!props.active) return
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return
      }

      if (e.code === 'Space') {
        e.preventDefault()
        setSpacePressed(true)
        return
      }

      if (e.ctrlKey || e.metaKey) {
        const k = e.key.toLowerCase()
        if (k === 's') {
          e.preventDefault()
          void handleExportImage()
        } else if (k === 'z' && !e.shiftKey) {
          e.preventDefault()
          handleUndo()
        } else if (k === 'y' || (k === 'z' && e.shiftKey)) {
          e.preventDefault()
          handleRedo()
        } else if (k === 'd') {
          e.preventDefault()
          setSelection(createEmptySelection(docWidth(), docHeight()))
          showToast('Deselected')
        } else if (k === 'a') {
          e.preventDefault()
          setSelection(selectAll(docWidth(), docHeight()))
          showToast('Selected All')
        }
        return
      }

      const key = e.key.toLowerCase()
      if (key === 'b') setActiveTool('brush')
      else if (key === 'e') setActiveTool('eraser')
      else if (key === 'g') setActiveTool('fill')
      else if (key === 'i') setActiveTool('eyedropper')
      else if (key === 'w') setActiveTool('magicWand')
      else if (key === 'c') setActiveTool('colorSelect')
      else if (key === 'm') setActiveTool('marquee')
      else if (key === 'h') setActiveTool('pan')
      else if (key === 'x') {
        const f = fgHex()
        setFgHex(bgHex())
        setBgHex(f)
      } else if (key === 'd') {
        setFgHex('#000000')
        setBgHex('#ffffff')
      } else if (key === '[') {
        setBrushSettings((s) => ({ ...s, size: Math.max(1, Math.round(s.size * 0.85) - 1) }))
      } else if (key === ']') {
        setBrushSettings((s) => ({ ...s, size: Math.min(256, Math.round(s.size * 1.15) + 1) }))
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        handleClearLayerOrSelection()
      }
    }

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false)
    }

    const onPaste = async (e: ClipboardEvent) => {
      if (!props.active) return
      const target = document.activeElement as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return
      }
      const items = e.clipboardData?.items
      if (!items) return
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile()
          if (!blob) continue
          e.preventDefault()
          if (layers().length >= MAX_LAYERS) {
            showToast(`Maximum ${MAX_LAYERS} layers reached`)
            return
          }
          try {
            const img = await blobToImage(blob)
            pushHistory('Paste Image Layer')
            const w = img.naturalWidth || img.width
            const h = img.naturalHeight || img.height
            const nl = createLayer(docWidth(), docHeight(), 'Pasted Layer')
            const ctx = nl.canvas.getContext('2d')!
            const scale = Math.min(docWidth() / w, docHeight() / h, 1)
            const dw = w * scale
            const dh = h * scale
            ctx.drawImage(img, (docWidth() - dw) / 2, (docHeight() - dh) / 2, dw, dh)
            nl.thumbnailUrl = renderLayerThumbnail(nl.canvas)
            setLayers((prev) => [...prev, nl])
            setActiveLayerId(nl.id)
            showToast('Pasted clipboard image as new layer')
          } catch (err) {
            console.error(err)
          }
          return
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('paste', onPaste)
    onCleanup(() => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('paste', onPaste)
    })
  })

  const viewportCursorClass = () => {
    if (spacePressed() || activeTool() === 'pan') return 'cursor-grab'
    if (activeTool() === 'brush' || activeTool() === 'eraser') return 'cursor-none'
    return 'cursor-crosshair'
  }

  return (
    <div
      class="flex h-full w-full flex-col overflow-hidden bg-[var(--bg-main)] text-[var(--text-main)]"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleWindowDrop}
    >
      {/* TOP WORKSTATION HEADER */}
      <header class="flex h-9 shrink-0 items-center justify-between border-b border-[var(--border-color)] bg-[var(--bg-panel-header)] px-3 z-30">
        <div class="flex items-center gap-2">
          <WorkspaceSwitcher mode="paint" onChangeMode={props.onSwitchMode} />

          <button
            title="New Canvas"
            class="flex items-center gap-1 rounded px-2 py-1 text-[11px] text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
            onClick={() => setIsNewModalOpen(true)}
          >
            <FilePlus2 size={13} />
            New
          </button>

          <button
            title="Import Image as Layer"
            class="flex items-center gap-1 rounded px-2 py-1 text-[11px] text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
            onClick={handleImportImageAsLayer}
          >
            <ImagePlus size={13} />
            Import Layer
          </button>

          <button
            title="Export Composited Image (Ctrl+S)"
            class="flex items-center gap-1 rounded px-2 py-1 text-[11px] text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
            onClick={handleExportImage}
          >
            <Download size={13} />
            Export
          </button>

          <button
            title="Copy Composite to Clipboard"
            class="flex items-center gap-1 rounded px-2 py-1 text-[11px] text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
            onClick={handleCopyComposite}
          >
            <ClipboardCopy size={13} />
          </button>

          <div class="relative">
            <button
              type="button"
              title="Send composite canvas directly to a Toolbox tool"
              class={`rounded px-2 py-1 font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer ${
                sendMenuOpen()
                  ? 'bg-[#383b40] text-white'
                  : 'text-[#8b949e] hover:bg-white/5 hover:text-[#f0f3f6]'
              }`}
              onClick={() => setSendMenuOpen((v) => !v)}
            >
              SEND TO ▾
            </button>
            <Show when={sendMenuOpen()}>
              <div
                class="absolute left-0 mt-1 w-56 max-h-80 overflow-y-auto dcc-scroll bg-[#32353a] border border-[#1c1d1f] shadow-xl rounded-[3px] py-1 z-50 text-[11px] font-mono text-[#f0f3f6]"
                onMouseLeave={() => setSendMenuOpen(false)}
              >
                <div class="px-3 py-1 text-[9px] uppercase tracking-wider text-[#8b949e] border-b border-[#1c1d1f] mb-1">
                  SEND PAINTED CANVAS TO:
                </div>
                <For each={IMAGE_HANDOFF_TARGETS.filter((t) => t.id !== 'texturepaint')}>
                  {(target) => (
                    <button
                      type="button"
                      onClick={() => {
                        setSendMenuOpen(false)
                        if (!compositeCanvasRef) return
                        redrawComposite()
                        props.onSendToToolbox(compositeCanvasRef, target.id)
                      }}
                      class="w-full text-left px-3 py-1.5 hover:bg-[#007acc] hover:text-white cursor-pointer flex items-center justify-between"
                    >
                      <span>{target.name}</span>
                      <span class="text-[9px] opacity-60">→</span>
                    </button>
                  )}
                </For>
              </div>
            </Show>
          </div>

          <div class="h-4 w-px bg-[var(--border-color)]" />

          {/* Undo / Redo */}
          <button
            disabled={undoStack().length === 0}
            title="Undo (Ctrl+Z)"
            class="rounded p-1 text-[var(--text-muted)] hover:bg-white/10 hover:text-white disabled:opacity-30"
            onClick={handleUndo}
          >
            <Undo2 size={14} />
          </button>
          <button
            disabled={redoStack().length === 0}
            title="Redo (Ctrl+Y)"
            class="rounded p-1 text-[var(--text-muted)] hover:bg-white/10 hover:text-white disabled:opacity-30"
            onClick={handleRedo}
          >
            <Redo2 size={14} />
          </button>

          <div class="h-4 w-px bg-[var(--border-color)]" />

          {/* Selection Actions */}
          <button
            title="Select All (Ctrl+A)"
            class="rounded px-1.5 py-0.5 text-[11px] text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
            onClick={() => setSelection(selectAll(docWidth(), docHeight()))}
          >
            All
          </button>
          <button
            title="Invert Selection"
            class="rounded px-1.5 py-0.5 text-[11px] text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
            onClick={() => setSelection(invertSelection(selection()))}
          >
            Invert
          </button>
          <button
            disabled={!selection().mask}
            title="Deselect (Ctrl+D)"
            class="rounded px-1.5 py-0.5 text-[11px] text-[var(--text-muted)] hover:bg-white/10 hover:text-white disabled:opacity-30"
            onClick={() => setSelection(createEmptySelection(docWidth(), docHeight()))}
          >
            Deselect
          </button>
        </div>

        {/* Viewport Zoom Controls */}
        <div class="flex items-center gap-1">
          <button
            title="Toggle Pixel Grid (visible at ≥ 400% zoom)"
            class={`rounded p-1 transition ${
              showPixelGrid()
                ? 'bg-white/15 text-white'
                : 'text-[var(--text-muted)] hover:bg-white/10 hover:text-white'
            }`}
            onClick={() => setShowPixelGrid((v) => !v)}
          >
            <Grid3x3 size={13} />
          </button>
          <button
            title="Zoom Out"
            class="rounded p-1 text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
            onClick={() => setZoom((z) => Math.max(0.1, Number((z / 1.25).toFixed(2))))}
          >
            <ZoomOut size={13} />
          </button>
          <button
            title="Reset to 100%"
            class="w-12 rounded bg-[var(--bg-input)] py-0.5 text-center font-mono text-[11px] text-white hover:bg-white/10"
            onClick={() => {
              setZoom(1)
              setPanX(0)
              setPanY(0)
            }}
          >
            {Math.round(zoom() * 100)}%
          </button>
          <button
            title="Zoom In"
            class="rounded p-1 text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
            onClick={() => setZoom((z) => Math.min(32, Number((z * 1.25).toFixed(2))))}
          >
            <ZoomIn size={13} />
          </button>
          <button
            title="Fit Canvas to Viewport"
            class="rounded p-1 text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
            onClick={fitToView}
          >
            <Maximize2 size={13} />
          </button>
        </div>
      </header>

      {/* CONTEXTUAL TOOL OPTIONS BAR */}
      <ToolOptionsBar
        tool={activeTool()}
        activeBrush={activeBrush()}
        brushSettings={brushSettings()}
        onUpdateBrush={(patch) => setBrushSettings((s) => ({ ...s, ...patch }))}
        randomizerOpen={randomizerOpen()}
        onToggleRandomizerOpen={() => setRandomizerOpen((v) => !v)}
        fillSettings={fillSettings()}
        onUpdateFill={(patch) => setFillSettings((s) => ({ ...s, ...patch }))}
        onFillEntireLayerNow={handleFillEntireLayer}
        selectionSettings={selectionSettings()}
        onUpdateSelection={(patch) => setSelectionSettings((s) => ({ ...s, ...patch }))}
        onSelectByForegroundColor={handleSelectByForegroundColor}
        eyedropperSampleAll={eyedropperSampleAll()}
        onToggleEyedropperSampleAll={setEyedropperSampleAll}
        fgHex={fgHex()}
      />

      <BrushRandomizerPopover
        open={randomizerOpen() && (activeTool() === 'brush' || activeTool() === 'eraser')}
        randomizer={brushSettings().randomizer}
        onChange={(randomizer) => setBrushSettings((s) => ({ ...s, randomizer }))}
        onClose={() => setRandomizerOpen(false)}
      />

      {/* MAIN WORKSPACE */}
      <div class="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT TOOL DOCK */}
        <aside class="flex w-11 shrink-0 flex-col items-center border-r border-[var(--border-color)] bg-[var(--bg-panel)] py-2">
          <div class="flex flex-col items-center gap-1">
            <For each={TOOLS}>
              {(t) => {
                const Icon = t.icon
                const active = () => activeTool() === t.id
                return (
                  <button
                    title={`${t.label} (${t.shortcut})`}
                    class={`flex h-8 w-8 items-center justify-center rounded transition ${
                      active()
                        ? 'bg-[var(--accent-color)] text-white shadow'
                        : 'text-[var(--text-muted)] hover:bg-white/10 hover:text-white'
                    }`}
                    onClick={() => setActiveTool(t.id)}
                  >
                    <Icon size={16} />
                  </button>
                )
              }}
            </For>
          </div>
        </aside>

        {/* CENTER INTERACTIVE VIEWPORT */}
        <main
          ref={viewportRef}
          onPointerDown={handleViewportPointerDown}
          onPointerMove={handleViewportPointerMove}
          onPointerUp={handleViewportPointerUp}
          onPointerLeave={() => setCursorDoc(null)}
          onWheel={handleWheel}
          class={`relative flex flex-1 items-center justify-center overflow-hidden bg-[#121212] ${viewportCursorClass()}`}
        >
          {/* Transformed Document Stage (absolutely positioned so flex never squishes aspect ratio) */}
          <div
            class="absolute top-1/2 left-1/2 shrink-0 shadow-[0_0_40px_rgba(0,0,0,0.75)] ring-1 ring-white/15"
            style={{
              width: `${docWidth() * zoom()}px`,
              height: `${docHeight() * zoom()}px`,
              transform: `translate(calc(-50% + ${panX()}px), calc(-50% + ${panY()}px))`
            }}
          >
            {/* Transparency Checkerboard */}
            <div class="dcc-checkerboard absolute inset-0" />

            {/* Composited Layer Stack Canvas */}
            <canvas
              ref={compositeCanvasRef}
              width={docWidth()}
              height={docHeight()}
              class={`absolute inset-0 h-full w-full max-w-none max-h-none ${zoom() >= 2 ? 'dcc-pixelated' : ''}`}
            />

            {/* Pixel Grid Overlay (Aseprite-style when zoomed in >= 400%) */}
            <Show when={showPixelGrid() && zoom() >= 4}>
              <div
                class="pointer-events-none absolute inset-0"
                style={{
                  'background-image':
                    'linear-gradient(to right, rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.12) 1px, transparent 1px)',
                  'background-size': `${zoom()}px ${zoom()}px`
                }}
              />
            </Show>

            {/* Animated Marching Ants Selection Overlay */}
            <canvas
              ref={antsCanvasRef}
              width={docWidth()}
              height={docHeight()}
              class="dcc-pixelated pointer-events-none absolute inset-0 h-full w-full max-w-none max-h-none"
            />

            {/* Live Marquee Drag Preview */}
            <Show when={marqueeDrag()}>
              {(mq) => {
                const left = () => Math.min(mq().x0, mq().x1) * zoom()
                const top = () => Math.min(mq().y0, mq().y1) * zoom()
                const width = () => Math.abs(mq().x1 - mq().x0) * zoom()
                const height = () => Math.abs(mq().y1 - mq().y0) * zoom()
                return (
                  <div
                    class="pointer-events-none absolute border border-dashed border-white bg-sky-400/15"
                    style={{
                      left: `${left()}px`,
                      top: `${top()}px`,
                      width: `${width()}px`,
                      height: `${height()}px`
                    }}
                  />
                )
              }}
            </Show>

            {/* Live Brush Shape Cursor Preview (ABR silhouette / procedural outline) */}
            <Show
              when={
                !spacePressed() && (activeTool() === 'brush' || activeTool() === 'eraser')
                  ? cursorDoc()
                  : null
              }
            >
              {(pos) => {
                const preview = createMemo(() => getBrushCursorPreview(activeBrush()))
                const drawW = () => {
                  const a = preview().aspect
                  const s = brushSettings().size
                  return Math.max(4, (a >= 1 ? s : s * a) * zoom())
                }
                const drawH = () => {
                  const a = preview().aspect
                  const s = brushSettings().size
                  return Math.max(4, (a >= 1 ? s / a : s) * zoom())
                }
                return (
                  <img
                    src={preview().url}
                    alt=""
                    draggable={false}
                    class="pointer-events-none absolute max-w-none max-h-none select-none"
                    style={{
                      left: `${pos().x * zoom()}px`,
                      top: `${pos().y * zoom()}px`,
                      width: `${drawW()}px`,
                      height: `${drawH()}px`,
                      transform: `translate(-50%, -50%) rotate(${brushSettings().angle}deg)`
                    }}
                  />
                )
              }}
            </Show>
          </div>

          {/* Toast Notification */}
          <Show when={toast()}>
            {(msg) => (
              <div class="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded border border-[var(--accent-color)]/60 bg-[#141414]/95 px-3 py-1.5 text-xs font-medium text-white shadow-xl">
                {msg()}
              </div>
            )}
          </Show>
        </main>

        {/* RIGHT DOCKABLE INSPECTOR */}
        <aside class="flex w-[304px] shrink-0 flex-col overflow-hidden border-l border-[var(--border-color)] bg-[var(--bg-panel)]">
          <ColorTexturePanel
            fgHex={fgHex()}
            bgHex={bgHex()}
            recentColors={recentColors()}
            paintSource={brushSettings().paintSource}
            textures={textures()}
            activeTextureId={activeTextureId()}
            textureScale={brushSettings().textureScale}
            onChangeFg={(hex) => setFgHex(hex)}
            onSwapColors={() => {
              const f = fgHex()
              setFgHex(bgHex())
              setBgHex(f)
            }}
            onChangePaintSource={(src) => {
              setBrushSettings((s) => ({ ...s, paintSource: src }))
              setFillSettings((f) => ({ ...f, paintSource: src }))
            }}
            onSelectTexture={(id) => setActiveTextureId(id)}
            onChangeTextureScale={(scale) =>
              setBrushSettings((s) => ({ ...s, textureScale: scale }))
            }
            onImportTexture={handleImportTexture}
          />

          <BrushLibraryPanel
            brushes={brushes()}
            activeBrushId={activeBrushId()}
            onSelectBrush={(id) => {
              setActiveBrushId(id)
              const found = brushes().find((b) => b.id === id)
              if (found) {
                setBrushSettings((s) => ({ ...s, spacing: found.defaultSpacing }))
              }
            }}
            onLoadAbr={handleLoadAbr}
            onRemovePack={(packName) => {
              setBrushes((prev) => {
                const remaining = prev.filter((b) => b.packName !== packName)
                if (!remaining.some((b) => b.id === activeBrushId()) && remaining.length > 0) {
                  setActiveBrushId(remaining[0].id)
                }
                return remaining
              })
              showToast(`Removed brush pack "${packName}"`)
            }}
          />

          <LayersPanel
            layers={layers()}
            activeLayerId={activeLayerId()}
            onSelectLayer={setActiveLayerId}
            onAddLayer={handleAddLayer}
            onDuplicateLayer={handleDuplicateLayer}
            onDeleteLayer={handleDeleteLayer}
            onClearLayer={handleClearLayerOrSelection}
            onFillLayer={handleFillEntireLayer}
            onMergeDown={handleMergeDown}
            onToggleVisibility={(id) =>
              setLayers((prev) =>
                prev.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l))
              )
            }
            onToggleLock={(id) =>
              setLayers((prev) =>
                prev.map((l) => (l.id === id ? { ...l, locked: !l.locked } : l))
              )
            }
            onRenameLayer={(id, name) =>
              setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, name } : l)))
            }
            onChangeBlendMode={(id, blendMode: BlendMode) =>
              setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, blendMode } : l)))
            }
            onChangeOpacity={(id, opacity) =>
              setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, opacity } : l)))
            }
            onReorderLayer={handleReorderLayer}
          />
        </aside>
      </div>

      {/* BOTTOM STATUS BAR */}
      <footer class="flex h-6 shrink-0 items-center justify-between border-t border-[var(--border-color)] bg-[var(--bg-panel-header)] px-3 font-mono text-[10px] text-[var(--text-muted)]">
        <div class="flex items-center gap-4">
          <span>
            Canvas: <strong class="text-white">{docWidth()}×{docHeight()}</strong>
          </span>
          <span>
            Cursor:{' '}
            <strong class="text-white">
              {cursorDoc()
                ? `${Math.floor(cursorDoc()!.x)}, ${Math.floor(cursorDoc()!.y)}`
                : '—'}
            </strong>
          </span>
          <span>
            Layer: <strong class="text-white">{activeLayer()?.name ?? 'None'}</strong> (
            {layers().length}/{MAX_LAYERS})
          </span>
        </div>

        <div class="flex items-center gap-4">
          <Show when={selection().selectedCount > 0}>
            <span class="text-sky-300">
              Selected: {selection().selectedCount.toLocaleString()} px
            </span>
          </Show>
          <span>Drop .abr or image files anywhere</span>
        </div>
      </footer>

      <NewCanvasModal
        open={isNewModalOpen()}
        currentWidth={docWidth()}
        currentHeight={docHeight()}
        onClose={() => setIsNewModalOpen(false)}
        onCreate={handleCreateDocument}
      />
    </div>
  )
}
