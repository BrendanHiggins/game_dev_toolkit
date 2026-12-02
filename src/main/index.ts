import { app, shell, BrowserWindow, ipcMain, dialog, clipboard, nativeImage } from 'electron'
import { join, relative, basename, dirname, extname } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import fs from 'fs'

interface IndexedTexture {
  fullPath: string
  relativePath: string
  name: string
  category: string
}

let cachedTextures: IndexedTexture[] | null = null

function getTexturesDir(): string {
  const candidates = app.isPackaged
    ? [join(process.resourcesPath, 'textures')]
    : [join(app.getAppPath(), 'textures'), join(__dirname, '../../textures')]
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir
  }
  return candidates[0]
}

function scanTexturesSync(rootDir: string): IndexedTexture[] {
  if (!fs.existsSync(rootDir)) return []
  const results: IndexedTexture[] = []
  const walk = (dir: string): void => {
    const entries = fs.readdirSync(dir, { withFileTypes: true })
    for (const entry of entries) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(full)
      } else if (entry.isFile() && /\.(png|jpe?g|webp)$/i.test(entry.name)) {
        results.push({
          fullPath: full,
          relativePath: relative(rootDir, full).replace(/\\/g, '/'),
          name: entry.name,
          category: basename(dirname(full))
        })
      }
    }
  }
  walk(rootDir)
  return results
}

function getIndexedTextures(): IndexedTexture[] {
  if (cachedTextures && cachedTextures.length > 0) return cachedTextures
  const scanned = scanTexturesSync(getTexturesDir())
  if (scanned.length > 0) cachedTextures = scanned
  return scanned
}

let mainWindow: BrowserWindow | null = null

function getAppIconPath(): string | undefined {
  const candidates = [
    join(__dirname, '../renderer/favicon.png'),
    join(app.getAppPath(), 'build/icon.png'),
    join(__dirname, '../../build/icon.png'),
    join(app.getAppPath(), 'conway-life-glider.png')
  ]
  for (const iconPath of candidates) {
    if (fs.existsSync(iconPath)) return iconPath
  }
  return undefined
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#2b2d30',
    title: 'Game Dev Toolkit',
    icon: getAppIconPath(),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // Load the local URL for development or the local HTML file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.gamedev.grabbag')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Window control IPC
  ipcMain.handle('window:minimize', () => {
    mainWindow?.minimize()
  })

  ipcMain.handle('window:maximize', () => {
    if (mainWindow?.isMaximized()) {
      mainWindow.unmaximize()
    } else {
      mainWindow?.maximize()
    }
    return mainWindow?.isMaximized() ?? false
  })

  ipcMain.handle('window:close', () => {
    mainWindow?.close()
  })

  ipcMain.handle('window:is-maximized', () => {
    return mainWindow?.isMaximized() ?? false
  })

  ipcMain.handle('file:open-abr', async () => {
    if (!mainWindow) return { canceled: true, files: [] }

    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Load Photoshop Brush Library (.abr)',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'Photoshop Brushes (*.abr)', extensions: ['abr'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    })

    if (canceled || !filePaths || filePaths.length === 0) {
      return { canceled: true, files: [] }
    }

    const files: Array<{ fileName: string; filePath: string; data: Uint8Array }> = []
    for (const filePath of filePaths) {
      try {
        const buf = await fs.promises.readFile(filePath)
        files.push({
          fileName: basename(filePath),
          filePath,
          data: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
        })
      } catch (err) {
        console.error('Failed to read ABR file:', filePath, err)
      }
    }

    return { canceled: false, files }
  })

  // Native Image File Dialogs & Save Handlers
  ipcMain.handle('file:save-image', async (_, { dataUrl, defaultName }: { dataUrl: string; defaultName: string }) => {
    if (!mainWindow) return { canceled: true }

    const ext = (defaultName || 'export.png').split('.').pop()?.toLowerCase()
    const baseFilters = [
      { name: 'PNG Image', extensions: ['png'] },
      { name: 'WebP Image', extensions: ['webp'] },
      { name: 'JPEG Image', extensions: ['jpg', 'jpeg'] },
      { name: 'All Files', extensions: ['*'] }
    ]
    const filters =
      ext === 'webp'
        ? [baseFilters[1], baseFilters[0], baseFilters[2], baseFilters[3]]
        : ext === 'jpg' || ext === 'jpeg'
          ? [baseFilters[2], baseFilters[0], baseFilters[1], baseFilters[3]]
          : baseFilters

    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Image',
      defaultPath: defaultName || 'export.png',
      filters
    })

    if (canceled || !filePath) {
      return { canceled: true }
    }

    try {
      const base64Data = dataUrl.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '')
      const buffer = Buffer.from(base64Data, 'base64')
      await fs.promises.writeFile(filePath, buffer)
      return { canceled: false, filePath }
    } catch (err: any) {
      console.error('Failed to save file:', err)
      return { canceled: false, error: err?.message || 'Write error' }
    }
  })

  ipcMain.handle('file:open-image', async () => {
    if (!mainWindow) return { canceled: true }

    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Open Source Image',
      properties: ['openFile'],
      filters: [
        { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    })

    if (canceled || !filePaths || filePaths.length === 0) {
      return { canceled: true }
    }

    const filePath = filePaths[0]
    try {
      const buffer = await fs.promises.readFile(filePath)
      const ext = filePath.split('.').pop()?.toLowerCase() || 'png'
      const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : 'image/png'
      const dataUrl = `data:${mime};base64,${buffer.toString('base64')}`
      const stat = await fs.promises.stat(filePath)
      const name = filePath.split(/[/\\]/).pop() || 'image.png'

      return {
        canceled: false,
        dataUrl,
        filePath,
        fileName: name,
        size: stat.size
      }
    } catch (err: any) {
      console.error('Failed to read file:', err)
      return { canceled: false, error: err?.message || 'Read error' }
    }
  })

  // Bundled texture library IPC
  ipcMain.handle(
    'textures:get-random',
    async (_, opts?: { count?: number; exclude?: string[] }) => {
      const all = getIndexedTextures()
      if (all.length === 0) return []

      const count = Math.max(1, Math.min(32, opts?.count ?? 1))
      const excludeSet = new Set(opts?.exclude ?? [])
      const filtered = all.filter((t) => !excludeSet.has(t.relativePath))
      const pool = filtered.length >= count ? [...filtered] : [...all]

      // Partial Fisher-Yates shuffle to pick `count` distinct random textures
      const pickCount = Math.min(count, pool.length)
      const picked: IndexedTexture[] = []
      for (let i = 0; i < pickCount; i++) {
        const j = i + Math.floor(Math.random() * (pool.length - i))
        const tmp = pool[i]
        pool[i] = pool[j]
        pool[j] = tmp
        picked.push(pool[i])
      }

      const items = await Promise.all(
        picked.map(async (item) => {
          const buffer = await fs.promises.readFile(item.fullPath)
          const ext = extname(item.fullPath).slice(1).toLowerCase()
          const mime =
            ext === 'jpg' || ext === 'jpeg'
              ? 'image/jpeg'
              : ext === 'webp'
                ? 'image/webp'
                : 'image/png'
          return {
            name: item.name,
            category: item.category,
            relativePath: item.relativePath,
            dataUrl: `data:${mime};base64,${buffer.toString('base64')}`
          }
        })
      )
      return items
    }
  )

  // Clipboard operations
  ipcMain.handle('clipboard:copy-image', async (_, dataUrl: string) => {
    try {
      const image = nativeImage.createFromDataURL(dataUrl)
      clipboard.writeImage(image)
      return true
    } catch (err) {
      console.error('Clipboard copy failed:', err)
      return false
    }
  })

  ipcMain.handle('clipboard:copy-text', async (_, text: string) => {
    clipboard.writeText(text)
    return true
  })

  ipcMain.handle('shell:reveal', (_, pathStr: string) => {
    shell.showItemInFolder(pathStr)
  })

  ipcMain.handle('app:info', () => {
    return {
      version: app.getVersion(),
      platform: process.platform,
      arch: process.arch,
      nodeVersion: process.versions.node,
      electronVersion: process.versions.electron
    }
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
