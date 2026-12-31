// Elementar · versão desktop (Electron). É a base para a versão Steam.
const { app, BrowserWindow, protocol, net, ipcMain, Menu, session } = require("electron");
const path = require("path");
const fs = require("fs");
const { pathToFileURL } = require("url");
const steam = require("./steam");
// a sobreposição da Steam (Shift+Tab) precisa das opções de GPU ANTES do app ficar pronto (depois elas são ignoradas)
steam.prepararSobreposicao();
// empacotado: sem porta de depuração remota (os fuses não cobrem esta opção)
if (app.isPackaged && app.commandLine.hasSwitch("remote-debugging-port")) app.exit(0);
// o jogo é offline: o Chromium não baixa componentes nem dicionários por conta própria
app.commandLine.appendSwitch("disable-component-update");

const PASTA_JOGO = path.join(__dirname, "jogo");
const PASTA_SAVES = () => path.join(app.getPath("userData"), "saves");

// O jogo é servido por app://elementar/ em vez de file://, para o fetch das artes funcionar
// do mesmo jeito que no navegador.
protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

const LIMITE_SAVE = 4 * 1024 * 1024; // um save de verdade tem poucos KB: texto gigante é save estragado
// só a página do próprio jogo fala com o app (um iframe ou conteúdo de fora nunca grava save nem conquista)
// (protocolo e host conferidos à parte: para um protocolo próprio como app:, o URL.origin do Node é "null",
// e a comparação antiga recusava TODA gravação: o save do desktop caía no armazenamento do navegador com aviso de erro)
const doJogo = e => {
  try { const u = new URL(e.senderFrame.url); return u.protocol === "app:" && u.host === "elementar"; } catch { return false; }
};

function arquivoSave(chave) {
  return path.join(PASTA_SAVES(), chave.replace(/[^a-z0-9_-]/gi, "_") + ".json");
}

// lê o save; vazio ou ilegível (queda de energia no meio da gravação), usa a cópia anterior (.bak)
function lerArquivo(arq) {
  try {
    const tam = fs.statSync(arq).size;
    if (!tam || tam > LIMITE_SAVE) return null;
    const t = fs.readFileSync(arq, "utf8");
    JSON.parse(t);
    return t;
  } catch { return null; }
}
ipcMain.on("save:ler", (e, chave) => {
  if (!doJogo(e)) { e.returnValue = null; return; }
  const arq = arquivoSave(chave);
  e.returnValue = lerArquivo(arq) ?? lerArquivo(arq + ".bak");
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
    // grava e força ir ao disco (fsync) antes de trocar: sem isso, uma queda de energia podia deixar o save com 0 bytes
    const fd = fs.openSync(tmp, "w");
    try { fs.writeSync(fd, texto, null, "utf8"); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    try { if (fs.statSync(alvo).size > 0) fs.copyFileSync(alvo, alvo + ".bak"); } catch {} // a versão anterior fica de reserva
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
    webPreferences: {
      preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false,
      devTools: !app.isPackaged, spellcheck: false // o corretor baixaria dicionários da internet na primeira caixa de texto
    }
  });
  // travou (GPU, falta de memória): recarrega em vez de deixar a janela preta
  janela.webContents.on("render-process-gone", (_e, d) => { if (d.reason !== "clean-exit") janela.reload(); });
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
// (app.exit na hora: com app.quit a segunda ainda chegava a abrir a janela e gravar)
const unica = app.requestSingleInstanceLock();
if (!unica) app.exit(0);
// nenhuma janela, webview ou página nova além da do jogo
app.on("web-contents-created", (_e, wc) => {
  wc.on("will-attach-webview", ev => ev.preventDefault());
  wc.setWindowOpenHandler(() => ({ action: "deny" }));
});
app.on("second-instance", () => {
  const j = BrowserWindow.getAllWindows()[0];
  if (j) { if (j.isMinimized()) j.restore(); j.focus(); }
});

// o jogo não pede câmera, microfone, localização nem notificações: só tela cheia, tela acesa e copiar o relatório,
// e só para a página do próprio jogo
const PERMITIDAS = new Set(["fullscreen", "screen-wake-lock", "clipboard-sanitized-write"]);
const daPagina = u => { try { const x = new URL(u); return x.protocol === "app:" && x.host === "elementar"; } catch { return false; } };
if (unica) app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  session.defaultSession.setPermissionRequestHandler((wc, p, ok, d) => ok(PERMITIDAS.has(p) && daPagina((d && d.requestingUrl) || wc.getURL())));
  session.defaultSession.setPermissionCheckHandler((wc, p, origem) => PERMITIDAS.has(p) && daPagina(origem));
  protocol.handle("app", req => {
    let u, rel;
    try { u = new URL(req.url); rel = decodeURIComponent(u.pathname).replace(/^\/+/, "") || "index.html"; }
    catch { return new Response("inválido", { status: 400 }); }
    if (u.host !== "elementar") return new Response("não encontrado", { status: 404 });
    const arq = path.normalize(path.join(PASTA_JOGO, rel));
    if (!arq.startsWith(PASTA_JOGO + path.sep)) return new Response("proibido", { status: 403 });
    // só arquivos: uma pasta virava listagem do Chromium
    try { if (!fs.statSync(arq).isFile()) return new Response("não encontrado", { status: 404 }); }
    catch { return new Response("não encontrado", { status: 404 }); }
    return net.fetch(pathToFileURL(arq).toString());
  });
  if (steam.iniciar(app.isPackaged) === "reiniciar") { app.quit(); return; }
  criarJanela();
});

app.on("window-all-closed", () => app.quit());
