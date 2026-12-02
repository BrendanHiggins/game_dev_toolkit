import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

export interface SaveImageResult {
  canceled: boolean
  filePath?: string
  error?: string
}

export interface OpenImageResult {
  canceled: boolean
  dataUrl?: string
  filePath?: string
  fileName?: string
  size?: number
  error?: string
}

export interface AppInfo {
  version: string
  platform: string
  arch: string
  nodeVersion: string
  electronVersion: string
}

export interface BundledTextureItem {
  name: string
  category: string
  relativePath: string
  dataUrl: string
}

export interface OpenAbrFile {
  fileName: string
  filePath: string
  data: Uint8Array
}

export interface OpenAbrResult {
  canceled: boolean
  files: OpenAbrFile[]
}

const api = {
  saveImage: (dataUrl: string, defaultName: string): Promise<SaveImageResult> =>
    ipcRenderer.invoke('file:save-image', { dataUrl, defaultName }),

  openImage: (): Promise<OpenImageResult> =>
    ipcRenderer.invoke('file:open-image'),

  openAbr: (): Promise<OpenAbrResult> =>
    ipcRenderer.invoke('file:open-abr'),

  getRandomTextures: (count = 1, exclude?: string[]): Promise<BundledTextureItem[]> =>
    ipcRenderer.invoke('textures:get-random', { count, exclude }),

  copyImageToClipboard: (dataUrl: string): Promise<boolean> =>
    ipcRenderer.invoke('clipboard:copy-image', dataUrl),

  copyTextToClipboard: (text: string): Promise<boolean> =>
    ipcRenderer.invoke('clipboard:copy-text', text),

  revealFile: (pathStr: string): Promise<void> =>
    ipcRenderer.invoke('shell:reveal', pathStr),

  minimizeWindow: (): Promise<void> =>
    ipcRenderer.invoke('window:minimize'),

  maximizeWindow: (): Promise<boolean> =>
    ipcRenderer.invoke('window:maximize'),

  closeWindow: (): Promise<void> =>
    ipcRenderer.invoke('window:close'),

  isWindowMaximized: (): Promise<boolean> =>
    ipcRenderer.invoke('window:is-maximized'),

  getAppInfo: (): Promise<AppInfo> =>
    ipcRenderer.invoke('app:info')
}

contextBridge.exposeInMainWorld('electron', electronAPI)
contextBridge.exposeInMainWorld('api', api)

export type Api = typeof api
