// Copia o jogo web (a mesma pasta que roda no navegador) para desktop/jogo/.
// O jogo continua tendo um único código: este script só junta os arquivos para empacotar.
const fs = require("fs");
const path = require("path");

// instalador para publicar: recusa o App ID de teste da Valve (480), senão as conquistas iriam para o "Spacewar"
if (process.argv.includes("--instalador")) {
  const id = parseInt(require("./package.json").steamAppId, 10);
  if (!(id > 0) || id === 480) {
    console.error(`steamAppId em desktop/package.json é ${id}: troque pelo App ID do Elementar no Steamworks antes de gerar o instalador.`);
    process.exit(1);
  }
  // sem o steamworks.js instalado o instalador sairia sem Steam (sem conquistas nem sobreposição), em silêncio
  try { require.resolve("steamworks.js"); } catch {
    console.error("steamworks.js não está instalado em desktop/node_modules: rode npm ci dentro de desktop/ antes do instalador.");
    process.exit(1);
  }
}

const raiz = path.resolve(__dirname, "..");
const destino = path.join(__dirname, "jogo");
const itens = ["index.html", "manifest.webmanifest", "css", "fontes", "js", "arte", "app"];

fs.rmSync(destino, { recursive: true, force: true });
fs.mkdirSync(destino, { recursive: true });
for (const item of itens) {
  const de = path.join(raiz, item);
  if (!fs.existsSync(de)) { console.warn(`aviso: ${item} não existe, pulando`); continue; }
  fs.cpSync(de, path.join(destino, item), { recursive: true });
}
console.log(`jogo copiado para ${destino}`);
