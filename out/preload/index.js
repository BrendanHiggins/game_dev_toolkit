"use strict";
const electron = require("electron");
const preload = require("@electron-toolkit/preload");
const api = {
  saveImage: (dataUrl, defaultName) => electron.ipcRenderer.invoke("file:save-image", { dataUrl, defaultName }),
  openImage: () => electron.ipcRenderer.invoke("file:open-image"),
  openAbr: () => electron.ipcRenderer.invoke("file:open-abr"),
  getRandomTextures: (count = 1, exclude) => electron.ipcRenderer.invoke("textures:get-random", { count, exclude }),
  copyImageToClipboard: (dataUrl) => electron.ipcRenderer.invoke("clipboard:copy-image", dataUrl),
  copyTextToClipboard: (text) => electron.ipcRenderer.invoke("clipboard:copy-text", text),
  revealFile: (pathStr) => electron.ipcRenderer.invoke("shell:reveal", pathStr),
  minimizeWindow: () => electron.ipcRenderer.invoke("window:minimize"),
  maximizeWindow: () => electron.ipcRenderer.invoke("window:maximize"),
  closeWindow: () => electron.ipcRenderer.invoke("window:close"),
  isWindowMaximized: () => electron.ipcRenderer.invoke("window:is-maximized"),
  getAppInfo: () => electron.ipcRenderer.invoke("app:info")
};
electron.contextBridge.exposeInMainWorld("electron", preload.electronAPI);
electron.contextBridge.exposeInMainWorld("api", api);
