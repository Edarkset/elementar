// Integração com a Steam (opcional). Sem Steam aberta ou sem o pacote steamworks.js,
// o jogo roda normalmente e isto não faz nada.
// O App ID vem de desktop/steam_appid.txt (480 é o app de teste "Spacewar" da Valve).
const fs = require("fs");
const path = require("path");

let cliente = null;

// a pasta do executável vem antes da pasta de trabalho: um atalho com outra pasta não troca o App ID
function lerAppId() {
  for (const p of [path.join(path.dirname(process.execPath), "steam_appid.txt"), path.join(__dirname, "steam_appid.txt"), path.join(process.cwd(), "steam_appid.txt")]) {
    try { const n = parseInt(fs.readFileSync(p, "utf8").trim(), 10); if (n > 0) return n; } catch {}
  }
  return 0;
}

// empacotado: se o jogo foi aberto fora da Steam, a Steam reabre pelo cliente dela (devolve "reiniciar").
// 480 é o app de teste da Valve: num pacote, avisa que o App ID de verdade ainda não foi posto.
function iniciar(empacotado) {
  const appId = lerAppId();
  if (!appId) return;
  if (empacotado && appId === 480) console.warn("steam_appid.txt ainda é 480 (app de teste da Valve): troque pelo App ID do Elementar antes de publicar");
  try {
    const steamworks = require("steamworks.js");
    if (empacotado && appId !== 480 && steamworks.restartAppIfNecessary && steamworks.restartAppIfNecessary(appId)) return "reiniciar";
    cliente = steamworks.init(appId);
    steamworks.electronEnableSteamOverlay();
    console.log(`Steam ligada (app ${appId}) para ${cliente.localplayer.getName()}`);
  } catch (e) {
    console.log("Steam indisponível, seguindo sem ela:", e.message);
    cliente = null;
  }
}

// O id da conquista no jogo (dados/fonte_conquistas.py) deve ser o mesmo "API Name"
// cadastrado no painel do Steamworks.
function conquista(id) {
  if (!cliente) return;
  try { if (!cliente.achievement.isActivated(id)) cliente.achievement.activate(id); } catch (e) { console.warn("conquista steam", id, e.message); }
}

module.exports = { iniciar, conquista };
