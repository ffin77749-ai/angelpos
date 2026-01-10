import { app, BrowserWindow, Menu, ipcMain, clipboard } from 'electron';
import { spawn, ChildProcess } from 'child_process';
import express from 'express';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

// Get __dirname for ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow: BrowserWindow | null = null;
let lanServer: http.Server | null = null;
let lanPort: number = 3001;
let backendProcess: ChildProcess | null = null;
let discoverResponder: any = null;

const PROD_NAME = app.getName();
const IS_RESTAURANT = PROD_NAME.toLowerCase().includes('restaurant');
const APP_TITLE = IS_RESTAURANT ? 'Angel POS Restaurant (Beta)' : 'Angel POS Retail';

const createWindow = () => {
  const isDev = !app.isPackaged;
  
  try {
    mainWindow = new BrowserWindow({
      width: 1920,
      height: 1080,
      minWidth: 1024,
      minHeight: 768,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: false,
      },
      icon: path.join(__dirname, '../assets/icon.png'),
    });

    mainWindow.setTitle(APP_TITLE);
    mainWindow.webContents.setZoomFactor(1);
    try {
      mainWindow.webContents.setVisualZoomLevelLimits(1, 1);
    } catch {}

    const startUrl = isDev
      ? 'http://localhost:5173'
      : `file://${path.normalize(path.join(__dirname, '../dist/index.html'))}`;

    mainWindow.loadURL(startUrl);

    if (isDev) {
      mainWindow.webContents.openDevTools();
    }

    mainWindow.on('closed', () => {
      mainWindow = null;
    });
  } catch (error) {
    console.error('Error creating window:', error);
    app.quit();
  }
};

app.on('ready', createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    if (lanServer) {
      lanServer.close();
      lanServer = null;
    }
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// IPC Handlers for printing
ipcMain.handle('print', async (event, options) => {
  if (mainWindow) {
    return new Promise((resolve) => {
      mainWindow!.webContents.print(options, (success) => {
        resolve(success);
      });
    });
  }
});

// IPC: LAN
ipcMain.handle('lan:info', async () => {
  const nets = os.networkInterfaces();
  const ips: string[] = [];
  Object.keys(nets).forEach((name) => {
    nets[name]?.forEach((net) => {
      if ((net as any).family === 'IPv4' && !(net as any).internal) {
        ips.push((net as any).address);
      }
    });
  });
  return {
    ips,
    hostname: os.hostname(),
    primaryIp: ips[0] || '',
    port: lanPort
  };
});

// Menu
const template: any[] = [
  {
    label: 'File',
    submenu: [
      {
        label: 'Exit',
        accelerator: 'CmdOrCtrl+Q',
        click: () => {
          app.quit();
        },
      },
    ],
  },
  {
    label: 'Edit',
    submenu: [
      { label: 'Undo', accelerator: 'CmdOrCtrl+Z', role: 'undo' },
      { label: 'Redo', accelerator: 'CmdOrCtrl+Y', role: 'redo' },
      { type: 'separator' },
      { label: 'Cut', accelerator: 'CmdOrCtrl+X', role: 'cut' },
      { label: 'Copy', accelerator: 'CmdOrCtrl+C', role: 'copy' },
      { label: 'Paste', accelerator: 'CmdOrCtrl+V', role: 'paste' },
    ],
  },
  {
    label: 'View',
    submenu: [
      { role: 'reload' },
      { role: 'forceReload' },
      { role: 'toggleDevTools' },
    ],
  },
];

Menu.setApplicationMenu(Menu.buildFromTemplate(template));

ipcMain.handle('lan:start', async (_event, args: { port?: number }) => {
  const port = args?.port || lanPort || 5173;
  if (lanServer) {
    return { running: true, port: lanPort };
  }
  const appHttp = express();
  const staticDir = path.normalize(path.join(__dirname, '../dist'));
  appHttp.use(express.static(staticDir));
  // Fallback to index.html for SPA routes (use middleware to avoid path-to-regexp issues)
  appHttp.use((_req, res) => {
    res.sendFile(path.join(staticDir, 'index.html'));
  });
  return new Promise((resolve, reject) => {
    try {
      lanServer = appHttp.listen(port, '0.0.0.0', () => {
        lanPort = port;
        // start UDP discovery responder so other clients can detect this Host
        try {
          const dgram = require('dgram');
          if (!discoverResponder) {
            discoverResponder = dgram.createSocket('udp4');
            const KEY = 'ANGEL_POS_DISCOVER';
            discoverResponder.on('message', (msg: Buffer, rinfo: any) => {
              try {
                const str = msg.toString('utf8');
                if (str !== KEY) return;
                // Only reply when lanServer is running (this app is Host)
                if (!lanServer) return;
                const payload = JSON.stringify({ host: os.hostname(), hostAddress: undefined, port: lanPort });
                discoverResponder.send(Buffer.from(payload), 0, Buffer.byteLength(payload), rinfo.port, rinfo.address, () => {});
              } catch (e) {}
            });
            try { discoverResponder.bind(41234); } catch (e) {}
          }
        } catch (e) {}
        resolve({ running: true, port });
      });
      lanServer.on('error', (err: any) => {
        reject(String(err));
      });
    } catch (e) {
      reject(String(e));
    }
  });
});

// IPC handlers to manage the demo backend server when running in Electron.
ipcMain.handle('backend:start', async (_event, args: { }) => {
  if (backendProcess) return { running: true };
  try {
    const backendPath = path.normalize(path.join(__dirname, '..', 'backend', 'server.ts'));
    // Spawn Node with ts-node loader to run TypeScript directly in dev.
    backendProcess = spawn('node', ['--loader', 'ts-node/esm', backendPath], {
      cwd: path.normalize(path.join(__dirname, '..')),
      env: process.env,
      stdio: 'ignore',
      detached: true
    });
    backendProcess.unref();
    return { running: true };
  } catch (e) {
    console.error('Failed to start backend process', e);
    backendProcess = null;
    return { running: false, error: String(e) };
  }
});

ipcMain.handle('backend:stop', async () => {
  if (!backendProcess) return { running: false };
  try {
    try { if (backendProcess && backendProcess.pid) { process.kill(-backendProcess.pid); } } catch {}
    backendProcess = null;
    return { running: false };
  } catch (e) {
    console.error('Failed to stop backend process', e);
    return { running: true, error: String(e) };
  }
});

ipcMain.handle('lan:stop', async () => {
  if (lanServer) {
    await new Promise<void>((resolve) => {
      lanServer!.close(() => resolve());
    });
    lanServer = null;
    try {
      if (discoverResponder) {
        try { discoverResponder.close(); } catch (e) {}
        discoverResponder = null;
      }
    } catch (e) {}
  }
  return { running: false };
});

// Clipboard write handler for renderer/preload fallback in Electron
ipcMain.handle('write-clipboard', async (_event, text: any) => {
  try {
    const str = text == null ? '' : String(text);
    clipboard.writeText(str);
    return { ok: true };
  } catch (err: any) {
    console.error('write-clipboard error', err);
    return { ok: false, err: String(err) };
  }
});

// Discovery: broadcast and collect host replies on LAN
ipcMain.handle('discover:hosts', async (_event, opts: { timeout?: number } = {}) => {
  const dgram = await import('dgram');
  const timeout = Math.max(500, Math.min(10000, (opts && opts.timeout) || 2000));
  const PORT = 41234;
  const KEY = 'ANGEL_POS_DISCOVER';

  return await new Promise<any[]>((resolve) => {
    const socket = dgram.createSocket('udp4');
    const replies: any[] = [];

    const onMessage = (msg: Buffer, rinfo: any) => {
      try {
        const str = msg.toString('utf8');
        const j = JSON.parse(str);
        // attach origin info
        j._from = { address: rinfo.address, port: rinfo.port };
        replies.push(j);
      } catch (e) {
        // ignore parse errors
      }
    };

    socket.on('error', () => {});
    socket.on('message', onMessage);

    socket.bind(() => {
      try {
        socket.setBroadcast(true);
      } catch (e) {}
      const payload = Buffer.from(KEY);
      // send broadcast
      socket.send(payload, 0, payload.length, PORT, '255.255.255.255', (err) => {
        if (err) {
          // still wait timeout and resolve empty
        }
      });
    });

    setTimeout(() => {
      try {
        socket.removeListener('message', onMessage);
        socket.close();
      } catch (e) {}
      resolve(replies);
    }, timeout);
  });
});
