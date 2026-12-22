import {existsSync} from 'node:fs'
import {readFile, writeFile} from 'node:fs/promises'
import {join} from 'node:path'

import {DEFAULT_PORT} from '@granite-devtools/protocol'
import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  type MenuItemConstructorOptions,
} from 'electron'

import {runAdbReverse} from './adb'
import {DevToolsCollector} from './collector'

const APP_NAME = 'Granite DevTools'
app.setName(APP_NAME)

let mainWindow: BrowserWindow | null = null
let collector: DevToolsCollector | null = null

const resolveIconPath = (): string | undefined => {
  const candidates = [
    join(process.resourcesPath, 'icon.png'),
    join(__dirname, '../../resources/icon.png'),
    join(app.getAppPath(), 'resources/icon.png'),
  ]
  return candidates.find((p) => existsSync(p))
}

const installAppMenu = (iconPath?: string): void => {
  app.setAboutPanelOptions({
    applicationName: APP_NAME,
    applicationVersion: app.getVersion(),
    iconPath,
  })

  const template: MenuItemConstructorOptions[] = [
    ...(process.platform === 'darwin'
      ? [
          {
            label: APP_NAME,
            submenu: [
              {role: 'about' as const, label: `About ${APP_NAME}`},
              {type: 'separator' as const},
              {role: 'hide' as const, label: `Hide ${APP_NAME}`},
              {role: 'hideOthers' as const},
              {role: 'unhide' as const},
              {type: 'separator' as const},
              {role: 'quit' as const, label: `Quit ${APP_NAME}`},
            ],
          },
        ]
      : []),
    {role: 'editMenu'},
    {role: 'viewMenu'},
    {role: 'windowMenu'},
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

const createWindow = (): BrowserWindow => {
  const iconPath = resolveIconPath()
  const icon = iconPath ? nativeImage.createFromPath(iconPath) : undefined
  if (icon && !icon.isEmpty() && process.platform === 'darwin') {
    app.dock?.setIcon(icon)
  }
  installAppMenu(iconPath)

  const win = new BrowserWindow({
    width: 1400,
    height: 880,
    minWidth: 1024,
    minHeight: 640,
    backgroundColor: '#0b0e14',
    titleBarStyle: 'hiddenInset',
    title: APP_NAME,
    icon,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return win
}

const registerIpc = (): void => {
  ipcMain.handle('devtools:get-status', () => collector?.getStatus())

  ipcMain.handle('devtools:adb-reverse', () => runAdbReverse(DEFAULT_PORT))

  ipcMain.handle('devtools:copy-text', (_event, text: string) => {
    clipboard.writeText(String(text ?? ''))
    return true
  })

  ipcMain.handle('devtools:export-session', async (_event, json: string) => {
    if (!mainWindow) return {isOk: false, message: 'No active window'}
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Export DevTools Session',
      defaultPath: `granite-devtools-${new Date().toISOString().replace(/[:.]/g, '-')}.json`,
      filters: [{name: 'JSON Session', extensions: ['json']}],
    })
    if (result.canceled || !result.filePath) {
      return {isOk: false, canceled: true}
    }
    await writeFile(result.filePath, json, 'utf8')
    return {isOk: true, filePath: result.filePath}
  })

  ipcMain.handle('devtools:import-session', async () => {
    if (!mainWindow) return {isOk: false, message: 'No active window'}
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Import DevTools Session',
      filters: [{name: 'JSON Session', extensions: ['json']}],
      properties: ['openFile'],
    })
    if (result.canceled || result.filePaths.length === 0) {
      return {isOk: false, canceled: true}
    }
    const content = await readFile(result.filePaths[0], 'utf8')
    return {isOk: true, content, filePath: result.filePaths[0]}
  })
}

void app.whenReady().then(() => {
  registerIpc()
  mainWindow = createWindow()

  collector = new DevToolsCollector(
    {
      onSessionUpdate: (session) => {
        mainWindow?.webContents.send('devtools:session', session)
      },
      onEvents: (events) => {
        mainWindow?.webContents.send('devtools:events', events)
      },
      onStatusChange: (status) => {
        mainWindow?.webContents.send('devtools:status', status)
      },
    },
    DEFAULT_PORT,
  )
  collector.start()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createWindow()
    }
  })
})

app.on('before-quit', () => {
  collector?.stop()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
