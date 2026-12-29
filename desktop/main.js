// Elementar · versão desktop (Electron). É a base para a versão Steam.
const { app, BrowserWindow, protocol, net, ipcMain, Menu, session } = require("electron");
const path = require("path");
const fs = require("fs");
const { pathToFileURL } = require("url");
const steam = require("./steam");

const PASTA_JOGO = path.join(__dirname, "jogo");
const PASTA_SAVES = () => path.join(app.getPath("userData"), "saves");

// O jogo é servido por app://elementar/ em vez de file://, para o fetch das artes funcionar
// do mesmo jeito que no navegador.
protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

const LIMITE_SAVE = 4 * 1024 * 1024; // um save de verdade tem poucos KB: texto gigante é save estragado
// só a página do próprio jogo fala com o app (um iframe ou conteúdo de fora nunca grava save nem conquista)
const doJogo = e => {
  try { return new URL(e.senderFrame.url).origin === "app://elementar"; } catch { return false; }
};

function arquivoSave(chave) {
  return path.join(PASTA_SAVES(), chave.replace(/[^a-z0-9_-]/gi, "_") + ".json");
}

ipcMain.on("save:ler", (e, chave) => {
  if (!doJogo(e)) { e.returnValue = null; return; }
  try {
    const arq = arquivoSave(chave);
    e.returnValue = fs.statSync(arq).size > LIMITE_SAVE ? null : fs.readFileSync(arq, "utf8");
  } catch { e.returnValue = null; }
});
// o antivírus ou o OneDrive às vezes prendem o arquivo por um instante (EPERM/EBUSY no Windows): tenta de novo
function renomear(de, para) {
  for (let i = 0; ; i++) {
    try { fs.renameSync(de, para); return; } catch (err) {
      if (i >= 4 || !["EPERM", "EBUSY", "EACCES"].includes(err.code)) throw err;
      const ate = Date.now() + 40 * (i + 1);
      while (Date.now() < ate) {}
    }
  }
}
ipcMain.on("save:gravar", (e, chave, texto) => {
  if (!doJogo(e) || typeof texto !== "string" || texto.length > LIMITE_SAVE) { e.returnValue = false; return; }
  try {
    fs.mkdirSync(PASTA_SAVES(), { recursive: true });
    const alvo = arquivoSave(chave), tmp = alvo + ".tmp";
    fs.writeFileSync(tmp, texto, "utf8");
    renomear(tmp, alvo);   // grava inteiro ou nada: o save nunca fica pela metade
    e.returnValue = true;
  } catch (err) { console.error("save", err); e.returnValue = false; }
});
ipcMain.on("app:empacotado", e => { e.returnValue = app.isPackaged; });
ipcMain.on("conquista", (e, id) => { if (doJogo(e)) steam.conquista(id); });
ipcMain.on("sair", e => { if (doJogo(e)) app.quit(); });

function criarJanela() {
  const janela = new BrowserWindow({
    width: 1280, height: 720, minWidth: 640, minHeight: 360,
    backgroundColor: "#120f1c", title: "Elementar", show: false,
    icon: path.join(PASTA_JOGO, "app", "icones", "icone-512.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false }
  });
  // o jogo nunca sai do próprio endereço (um link estranho não abre dentro do app)
  janela.webContents.on("will-navigate", (e, url) => { if (!url.startsWith("app://elementar/")) e.preventDefault(); });
  janela.once("ready-to-show", () => janela.show());
  janela.webContents.on("before-input-event", (e, tecla) => {
    if (tecla.type !== "keyDown") return;
    if (tecla.key === "F11" || (tecla.alt && tecla.key === "Enter")) { janela.setFullScreen(!janela.isFullScreen()); e.preventDefault(); }
    if (tecla.key === "F12" && !app.isPackaged) janela.webContents.toggleDevTools();
  });
  janela.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  janela.loadURL("app://elementar/index.html");
}

// uma janela só: duas abertas gravariam o mesmo save e uma apagaria o progresso da outra
if (!app.requestSingleInstanceLock()) app.quit();
app.on("second-instance", () => {
  const j = BrowserWindow.getAllWindows()[0];
  if (j) { if (j.isMinimized()) j.restore(); j.focus(); }
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  // o jogo não pede câmera, microfone, localização nem notificações: só tela cheia e tela acesa
  session.defaultSession.setPermissionRequestHandler((wc, permissao, ok) => ok(permissao === "fullscreen" || permissao === "wake-lock"));
  protocol.handle("app", req => {
    const rel = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, "") || "index.html";
    const arq = path.normalize(path.join(PASTA_JOGO, rel));
    if (!arq.startsWith(PASTA_JOGO + path.sep)) return new Response("proibido", { status: 403 });
    return net.fetch(pathToFileURL(arq).toString());
  });
  if (steam.iniciar(app.isPackaged) === "reiniciar") { app.quit(); return; }
  criarJanela();
});

app.on("window-all-closed", () => app.quit());
