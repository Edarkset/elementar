// Teste do fluxo de telas novas, jogando de verdade (fora da simulação): tela de nível com Pular e Banir,
// Vitória da Jornada, Abismo, "Jogar de novo" e pausa pelo teclado. Sai com código 1 se algo falhar ou se a página der erro.
//   node testes/fluxo.js                 (sobe um servidor próprio numa porta livre)
//   node testes/fluxo.js --url http://127.0.0.1:8765/
const { chromium } = require("playwright");
const http = require("http"),
  fs = require("fs"),
  path = require("path");
const RAIZ = path.join(__dirname, "..");
const TIPOS = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webp": "image/webp",
  ".png": "image/png",
  ".svg": "image/svg+xml"
};
function servidor() {
  return new Promise(ok => {
    const s = http
      .createServer((req, res) => {
        let u = decodeURIComponent(req.url.split("?")[0]);
        if (u.endsWith("/")) u += "index.html";
        const f = path.join(RAIZ, u);
        if (!f.startsWith(RAIZ)) {
          res.writeHead(403);
          return res.end();
        }
        fs.readFile(f, (e, d) => {
          if (e) {
            res.writeHead(404);
            return res.end();
          }
          res.writeHead(200, { "Content-Type": TIPOS[path.extname(f)] || "application/octet-stream" });
          res.end(d);
        });
      })
      .listen(0, "127.0.0.1", () => ok(s));
  });
}
let URL = (() => {
  const i = process.argv.indexOf("--url");
  return i > 0 ? process.argv[i + 1] : null;
})();
const falhas = [];
const conferir = (ok, msg) => {
  console.log((ok ? "ok    " : "FALHA ") + msg);
  if (!ok) falhas.push(msg);
};
(async () => {
  const srv = URL ? null : await servidor();
  if (srv) URL = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 900, height: 600 } })).newPage();
  const erros = [];
  p.on("pageerror", e => erros.push(e.message));
  await p.goto(URL + "?teste");
  await p.waitForFunction(() => typeof novaRun === "function" && typeof MANIFESTO !== "undefined" && MANIFESTO);
  await p.evaluate(() => {
    localStorage.clear();
  });
  await p.reload();
  await p.waitForFunction(() => typeof novaRun === "function" && typeof MANIFESTO !== "undefined" && MANIFESTO);
  // começa uma run de verdade e pula a abertura
  await p.evaluate(() => {
    const pacto = ["agua", "raio"];
    const id = META.liberados.find(i => pacto.includes(LINHA[i].elemento));
    document.getElementById("telaMenu").classList.remove("ativa");
    novaRun(pacto, id);
    iniciarMapa();
  });
  await p.waitForTimeout(400);
  await p.keyboard.press("Space");
  await p.waitForFunction(() => J && !J.intro, null, { timeout: 15000 });
  // primeira tela da run: o Presságio
  await p.waitForTimeout(500);
  if (await p.evaluate(() => document.getElementById("cartasTitulo").textContent === "Presságio")) await p.click("#cartas .carta");
  await p.waitForTimeout(500);
  // tela de nível: Pular e Banir (aparecem depois da primeira partida)
  await p.evaluate(() => {
    META.recorde = Math.max(1, META.recorde || 0);
  });
  const cartas = () => p.evaluate(() => [...document.querySelectorAll("#cartas .carta")].map(b => (b.querySelector("b") || b).textContent));
  await p.evaluate(() => {
    ganharXp(J.xpProx + 1);
  });
  await p.waitForFunction(() => document.getElementById("telaCartas").classList.contains("ativa"), null, { timeout: 15000 });
  const rodape = await p.evaluate(() => [...document.querySelectorAll("#cartasRodape button")].map(b => b.textContent));
  conferir(
    rodape.some(t => t.startsWith("Pular")),
    "tela de nível tem Pular"
  );
  conferir(
    rodape.some(t => t.startsWith("Banir")),
    "tela de nível tem Banir"
  );
  // teclado (e controle): as setas movem o foco entre as cartas
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("ArrowRight");
  conferir(
    await p.evaluate(() => !!document.activeElement && !!document.activeElement.closest("#telaCartas")),
    "setas movem o foco nas cartas"
  );
  // a trava de 350 ms: um clique logo ao abrir não escolhe
  const antes = await cartas();
  await p.waitForTimeout(400);
  await p.evaluate(() => [...document.querySelectorAll("#cartasRodape button")].find(b => b.textContent.startsWith("Banir")).click());
  const banivel = await p.evaluate(() => document.getElementById("cartas").classList.contains("banindo"));
  conferir(banivel, "modo Banir marca as cartas");
  await p.click("#cartas .carta");
  await p.waitForTimeout(300);
  const banidos = await p.evaluate(() => (R.banidos || []).length);
  conferir(banidos === 1 && (await p.evaluate(() => R.banir)) === 1, "Banir tira uma carta e gasta 1 dos 2 usos");
  const depois = await cartas();
  conferir(
    depois.length === antes.length - 1,
    "Banir tira só a carta tocada (sem sortear a mão de novo): " + antes.length + "→" + depois.length
  );
  conferir(
    await p.evaluate(() =>
      [...document.querySelectorAll("#cartasRodape button")].every(b => !b.textContent.startsWith("Banir") || b.style.display === "none")
    ),
    "um banimento por tela"
  );
  const vida0 = await p.evaluate(() => {
    J.vida = J.vidaMax * 0.5;
    return J.vida;
  });
  await p.waitForTimeout(400);
  await p.evaluate(() => [...document.querySelectorAll("#cartasRodape button")].find(b => b.textContent.startsWith("Pular")).click());
  await p.waitForTimeout(300);
  conferir((await p.evaluate(() => J.vida)) > vida0, "Pular cura");
  conferir(!(await p.evaluate(() => document.getElementById("telaCartas").classList.contains("ativa"))), "Pular fecha a tela");
  // pausa pelo teclado
  await p.keyboard.press("Escape");
  await p.waitForTimeout(200);
  conferir(await p.evaluate(() => pausado), "Esc pausa");
  await p.waitForTimeout(400);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(300);
  conferir(!(await p.evaluate(() => pausado)), "Esc de novo volta ao jogo");
  // vitória da Jornada: chefe do mapa 9 vencido
  await p.evaluate(() => {
    R.profundidade = 9;
    J.fim = true;
    J.portalEm = 0.01;
  });
  await p.waitForFunction(() => document.getElementById("cartasTitulo").textContent === "Jornada completa!", null, { timeout: 15000 });
  conferir(true, "tela de Vitória aparece no mapa 9");
  await p.waitForTimeout(400);
  await p.evaluate(() => [...document.querySelectorAll("#cartas .carta")].find(b => /Abismo/.test(b.textContent)).click());
  await p.waitForTimeout(500);
  conferir(await p.evaluate(() => R.abismo === true), "Seguir no Abismo marca a run");
  // derrota: "Jogar de novo" leva direto ao mapa com a mesma Aliança e o mesmo monstro inicial
  const ini = await p.evaluate(() => R.inicial);
  await p.evaluate(() => {
    document.getElementById("telaCartas").classList.remove("ativa");
    derrota();
  });
  await p.waitForTimeout(500);
  const fim = await cartas();
  conferir(fim.includes("Jogar de novo"), "fim de run tem Jogar de novo");
  conferir(!fim.includes("Copiar relatório"), "relatório escondido fora do moderador");
  await p.waitForTimeout(400);
  await p.evaluate(() => [...document.querySelectorAll("#cartas .carta")].find(b => /Jogar de novo/.test(b.textContent)).click());
  await p.waitForFunction(() => R && R.profundidade === 0 && !R.abismo && J && !J.fim, null, { timeout: 15000 });
  conferir((await p.evaluate(() => R.inicial)) === ini && ini, "Jogar de novo vai direto ao mapa com o mesmo monstro inicial");
  // regras de 3: a Execução (Assassino) acaba com o inimigo comum abaixo de 15%, nunca com elite nem chefe
  const exec = await p.evaluate(() => {
    const antes = SIN.execucao;
    SIN.execucao = true;
    const teste = elite => {
      spawnInimigo();
      const e = J.inimigos[J.inimigos.length - 1];
      e.elite = elite;
      e.max = 100;
      e.hp = 15;
      ferir(e, 1, "sombra");
      const vivo = e.hp > 0;
      e.hp = 0;
      return vivo;
    };
    const r = { comum: teste(false), elite: teste(true) };
    SIN.execucao = antes;
    vibrar(20); // sem celular: não faz nada e não quebra
    return r;
  });
  conferir(!exec.comum && exec.elite, "Execução mata o comum abaixo de 15% e poupa a elite");
  // Encerrar a Jornada: tela de Vitória com o prêmio de +50%
  await p.waitForTimeout(400);
  await p.keyboard.press("Space");
  await p.waitForFunction(() => J && !J.intro, null, { timeout: 15000 });
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    document.getElementById("telaCartas").classList.remove("ativa");
    defPausado(false);
    R.profundidade = 9;
    J.fim = true;
    J.portalEm = 0.01;
  });
  await p.waitForFunction(() => document.getElementById("cartasTitulo").textContent === "Jornada completa!", null, { timeout: 15000 });
  const jor = await p.evaluate(() => META.jornadas || 0);
  await p.waitForTimeout(400);
  await p.evaluate(() => [...document.querySelectorAll("#cartas .carta")].find(b => /Encerrar/.test(b.textContent)).click());
  await p.waitForTimeout(500);
  conferir(
    (await p.evaluate(() => document.getElementById("cartasTitulo").textContent)) === "Vitória!",
    "Encerrar mostra a tela de Vitória"
  );
  conferir(jor >= 1, "a Jornada vencida conta em META.jornadas");
  conferir(erros.length === 0, "nenhum erro na página" + (erros.length ? ": " + erros.slice(0, 3).join(" | ") : ""));
  await b.close();
  if (srv) srv.close();
  console.log(falhas.length ? `${falhas.length} falha(s).` : "Fluxo das telas: tudo certo.");
  process.exit(falhas.length ? 1 : 0);
})();
