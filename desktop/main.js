const { app, BrowserWindow, shell, Menu, ipcMain, session, nativeTheme } = require('electron');
const { pathToFileURL } = require('url');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');

const SITE = 'https://riddle-diddle-preview.vercel.app';
const SITE_HOST = new URL(SITE).host;
const RELEASES = 'https://github.com/OpenSoft-Labs/riddle-fiddle-desktop/releases';

// ---------- settings (stored as JSON in the user data folder) ----------
const DEFAULTS = { autoCheck: true, launchAtLogin: false, setupDone: false };
const ICON = path.join(__dirname, 'build', 'icon.png');
const PARTITION = 'persist:riddle-diddle';   // keeps the Supabase login between launches, isolated from other sessions
const APP_URL_PREFIX = pathToFileURL(__dirname + path.sep).href;
const IS_DEV = !app.isPackaged;

// The product was renamed from "Riddle Diddle"; keep using the old data folder so logins and settings survive the update.
app.setPath('userData', path.join(app.getPath('appData'), 'Riddle Diddle'));

app.enableSandbox();

// Only one copy of the app may run. A second launch (for example one started by the installer after an update)
// just brings the existing window to the front and exits, so launches can never pile up.
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
app.on('second-instance', () => {
  if (mainWin) {
    if (mainWin.isMinimized()) mainWin.restore();
    mainWin.show();
    mainWin.focus();
  }
});

// Treat the remote site as untrusted: https + exact host only (URL parsing, not string prefixes).
function isOurSite(url) {
  try { const u = new URL(url); return u.protocol === 'https:' && u.host === SITE_HOST; } catch { return false; }
}
// IPC is only ever accepted from our own bundled pages, never from the website.
function trusted(event) {
  try { return !!event.senderFrame && event.senderFrame.url.startsWith(APP_URL_PREFIX); } catch { return false; }
}
function openExternalSafe(url) {
  try { const u = new URL(url); if (u.protocol === 'https:') shell.openExternal(u.href); } catch { /* ignore */ }
}
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
function readSettings() {
  try { return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) }; }
  catch { return { ...DEFAULTS }; }
}
function writeSettings(s) { fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2)); }

// ---------- windows ----------
let mainWin = null;
const panels = {};

function createMain() {
  mainWin = new BrowserWindow({
    width: 1100, height: 800, minWidth: 380, minHeight: 560,
    title: 'Riddle Fiddle',
    icon: ICON,
    webPreferences: {
      partition: PARTITION, contextIsolation: true, nodeIntegration: false, sandbox: true,
      webSecurity: true, allowRunningInsecureContent: false, devTools: IS_DEV,
    },
  });
  mainWin.loadURL(SITE);

  mainWin.webContents.on('did-fail-load', (_e, code, _d, _u, isMainFrame) => {
    if (isMainFrame && code !== -3) mainWin.loadFile(path.join(__dirname, 'offline.html'));
  });

  mainWin.webContents.setWindowOpenHandler(({ url }) => {
    if (isOurSite(url)) return { action: 'allow' };
    openExternalSafe(url);
    return { action: 'deny' };
  });
  mainWin.webContents.on('will-navigate', (e, url) => {
    if (!isOurSite(url) && !url.startsWith(APP_URL_PREFIX)) { e.preventDefault(); openExternalSafe(url); }
  });
  mainWin.webContents.on('did-finish-load', syncFromSite);
  mainWin.webContents.on('did-navigate-in-page', syncFromSite);
  const themeTimer = setInterval(syncFromSite, 2000);   // picks up the theme toggle on the page within a couple of seconds
  mainWin.on('closed', () => { clearInterval(themeTimer); mainWin = null; });
}

function openPanel(name, title, size) {
  syncFromSite();
  if (panels[name] && !panels[name].isDestroyed()) { panels[name].focus(); return; }
  const win = new BrowserWindow({
    width: size[0], height: size[1], title, resizable: false, minimizable: false,
    parent: mainWin || undefined,
    icon: ICON,
    modal: name === 'setup',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true, devTools: IS_DEV,
    },
  });
  win.setMenuBarVisibility(false);
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.loadFile(path.join(__dirname, `${name}.html`));
  panels[name] = win;
}
const openSettings = () => openPanel('settings', 'Settings', [520, 560]);
const openAbout = () => openPanel('about', 'About Riddle Fiddle', [460, 480]);
const openSetup = () => openPanel('setup', 'Welcome to Riddle Fiddle', [520, 540]);

// ---------- updates ----------
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = false;
autoUpdater.allowPrerelease = true; // early-access builds are published as prereleases

let updateState = { state: 'idle' };
function pushStatus(s) {
  updateState = s;
  for (const w of BrowserWindow.getAllWindows()) {
    if (!w.isDestroyed()) w.webContents.send('update:status', s);
  }
}

autoUpdater.on('checking-for-update', () => pushStatus({ state: 'checking' }));
autoUpdater.on('update-available', (i) => pushStatus({ state: 'available', version: i.version }));
autoUpdater.on('update-not-available', () => pushStatus({ state: 'none' }));
autoUpdater.on('download-progress', (p) => pushStatus({ state: 'downloading', percent: Math.round(p.percent) }));
autoUpdater.on('update-downloaded', (i) => pushStatus({ state: 'downloaded', version: i.version }));
autoUpdater.on('error', (err) => pushStatus({ state: 'error', message: String((err && err.message) || err).slice(0, 200) }));

async function checkForUpdates() {
  if (!app.isPackaged) {
    pushStatus({ state: 'error', message: 'Updates only work in the installed app, not in development.' });
    return;
  }
  try { await autoUpdater.checkForUpdates(); }
  catch (e) { pushStatus({ state: 'error', message: String(e.message || e).slice(0, 200) }); }
}

ipcMain.handle('info', (e) => !trusted(e) ? null : ({
  version: app.getVersion(), electron: process.versions.electron, platform: process.platform,
  site: SITE, releases: RELEASES, update: updateState,
}));
ipcMain.handle('settings:get', (e) => (trusted(e) ? readSettings() : null));
ipcMain.handle('settings:set', (e, key, value) => {
  if (!trusted(e)) return null;
  if (!(key in DEFAULTS) || typeof value !== 'boolean') return readSettings();
  const s = { ...readSettings(), [key]: value };
  writeSettings(s);
  if (key === 'launchAtLogin') app.setLoginItemSettings({ openAtLogin: value });
  return s;
});
ipcMain.handle('update:check', (e) => { if (trusted(e)) return checkForUpdates(); });
ipcMain.handle('update:download', async (e) => {
  if (!trusted(e)) return;
  // macOS builds are unsigned, so in-place install can't work there; send people to the release page.
  if (process.platform === 'darwin') { openExternalSafe(RELEASES); return; }
  try { await autoUpdater.downloadUpdate(); }
  catch (e) { pushStatus({ state: 'error', message: String(e.message || e).slice(0, 200) }); }
});
// Runs the downloaded installer, then relaunches the app.
// Silent (no wizard) so updates run by themselves, then the app relaunches.
ipcMain.handle('update:install', (e) => { if (trusted(e)) autoUpdater.quitAndInstall(true, true); });
ipcMain.handle('open-external', (e, url) => { if (trusted(e) && typeof url === 'string') openExternalSafe(url); });

// ---------- website toolbar + theme, mirrored in the app ----------
// The View menu shows the same links, in the same order, as the website's toolbar. It is read from the live page so it can never
// drift; this list is only used until the first page has loaded (and if the page cannot be read).
const FALLBACK_NAV = [
  ['index.html', "🧩 Today's challenge"], ['archive.html', '📚 Archive'], ['create.html', '✏️ Submit'],
  ['leaderboard.html', '🏆 Leaderboard'], ['about.html', '💡 About'], ['account.html', '👤 Account'],
];
let siteNav = FALLBACK_NAV;
const READ_NAV = "Array.from(document.querySelectorAll('nav.nav-buttons a')).map(function(a){return [a.getAttribute('href'), a.textContent.trim()]})";
const READ_THEME = "(function(){try{return localStorage.getItem('theme')}catch(e){return null}})()";

async function syncFromSite() {
  try {
    if (!mainWin || mainWin.isDestroyed() || !isOurSite(mainWin.webContents.getURL())) return;
    const theme = await mainWin.webContents.executeJavaScript(READ_THEME);
    // The Settings/About/Setup windows follow the system colour scheme, which we point at the website's choice.
    nativeTheme.themeSource = theme === 'dark' || theme === 'light' ? theme : 'system';
    const links = await mainWin.webContents.executeJavaScript(READ_NAV);
    const clean = (Array.isArray(links) ? links : []).filter((l) => Array.isArray(l) && /^[a-z]+\.html$/.test(l[0]) && typeof l[1] === 'string' && l[1].length > 0 && l[1].length <= 40);
    if (clean.length && JSON.stringify(clean) !== JSON.stringify(siteNav)) { siteNav = clean; buildMenu(); }
  } catch { /* page not ready; try again later */ }
}

// ---------- menu ----------
function buildMenu() {
  const isMac = process.platform === 'darwin';
  const appItems = [
    { label: 'About Riddle Fiddle', click: openAbout },
    { label: 'Check for Updates…', click: () => { openSettings(); checkForUpdates(); } },
    { label: 'Settings…', accelerator: 'CmdOrCtrl+,', click: openSettings },
    { label: 'Sign out and clear app data', click: async () => {
        await session.fromPartition(PARTITION).clearStorageData();
        if (mainWin) mainWin.loadURL(SITE);
      } },
    { type: 'separator' },
    isMac ? { role: 'quit' } : { role: 'quit', label: 'Exit' },
  ];
  const template = [
    { label: isMac ? 'Riddle Fiddle' : 'File', submenu: appItems },
    { label: 'View', submenu: [
      { label: 'Home', accelerator: 'CmdOrCtrl+H', click: () => mainWin && mainWin.loadURL(SITE) },
      ...siteNav.map(([href, label], i) => ({ label, accelerator: i < 9 ? `CmdOrCtrl+${i + 1}` : undefined, click: () => mainWin && mainWin.loadURL(`${SITE}/${href}`) })),
      { type: 'separator' },
      { role: 'reload' }, { role: 'togglefullscreen' }, { type: 'separator' },
      { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' },
    ] },
    { label: 'Help', submenu: [
      { label: 'Report an issue or suggest a feature', click: () => openExternalSafe('https://github.com/OpenSoft-Labs/riddle-fiddle/issues/new/choose') },
      { label: 'Release notes', click: () => openExternalSafe(RELEASES) },
      ...(isMac ? [] : [{ type: 'separator' }, { label: 'About Riddle Fiddle', click: openAbout }]),
    ] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ---------- lifecycle ----------
// Global guards: no webviews, and deny every permission request (camera, mic, location, notifications...).
app.on('web-contents-created', (_e, contents) => {
  contents.on('will-attach-webview', (ev) => ev.preventDefault());
});

app.whenReady().then(() => {
  if (!gotLock) return;
  for (const ses of [session.defaultSession, session.fromPartition(PARTITION)]) {
    ses.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
    ses.setPermissionCheckHandler(() => false);
  }
  buildMenu();
  createMain();
  if (!readSettings().setupDone) setTimeout(openSetup, 1200); // first-run setup
  if (readSettings().autoCheck) setTimeout(checkForUpdates, 5000);
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createMain(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
