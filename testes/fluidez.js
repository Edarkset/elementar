// Elementar · régua de fluidez. Mede o custo de cada quadro com a horda cheia, no navegador de teste.
//   node testes/fluidez.js                      (4 reinos, 360 quadros cada)
//   node testes/fluidez.js --perfil             (também lista as funções que mais gastam tempo)
//   node testes/fluidez.js --saida x.json       (guarda os números para comparar depois)
// O navegador de teste não tem placa de vídeo: os milissegundos são maiores que num aparelho real. Vale para comparar
// antes e depois, na mesma máquina, não como número absoluto.
const { chromium } = require("playwright");
const http = require("http"),
  fs = require("fs"),
  path = require("path");
const RAIZ = path.join(__dirname, "..");
const arg = (n, d) => {
  const i = process.argv.indexOf("--" + n);
  return i < 0 ? d : process.argv[i + 1] === undefined || process.argv[i + 1].startsWith("--") ? true : process.argv[i + 1];
};
const QUADROS = +arg("quadros", 360),
  PERFIL = !!arg("perfil", false),
  SAIDA = arg("saida", ""),
  REINOS = String(arg("reinos", "grecia,japao,eslavo,reino_agua")).split(",");
const TIPOS = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml"
};

function servidor() {
  return new Promise(ok => {
    const s = http
      .createServer((req, res) => {
        let u = decodeURIComponent(req.url.split("?")[0]);
        if (u.endsWith("/")) u += "index.html";
        const f = path.join(RAIZ, u);
        if (!f.startsWith(RAIZ)) return (res.writeHead(403), res.end());
        fs.readFile(f, (e, d) => {
          if (e) return (res.writeHead(404), res.end());
          res.writeHead(200, { "Content-Type": TIPOS[path.extname(f)] || "application/octet-stream" });
          res.end(d);
        });
      })
      .listen(0, "127.0.0.1", () => ok(s));
  });
}
const pct = (a, q) => {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};

(async () => {
  const s = await servidor(),
    base = `http://127.0.0.1:${s.address().port}/`,
    b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const erros = [];
  p.on("pageerror", e => erros.push(e.message));
  await p.goto(base + "?teste");
  await p.waitForFunction(() => typeof novaRun === "function" && typeof MANIFESTO !== "undefined" && MANIFESTO);
  await p.evaluate(() => {
    try {
      localStorage.clear();
    } catch (e) {}
    window.confirm = () => true;
  });
  const cdp = PERFIL ? await ctx.newCDPSession(p) : null;
  if (cdp) await cdp.send("Profiler.enable");
  const saida = { reinos: {}, quadros: QUADROS };
  const perfis = [];
  for (const u of REINOS) {
    await p.evaluate(u => {
      fechar();
      $("telaMenu").classList.remove("ativa");
      const els = ["fogo", "agua", "raio"],
        ids = D.linhas.filter(l => els.includes(l.elemento)).map(l => l.id);
      comecarTeste(
        els,
        [
          { id: ids[0], nivel: 20, ramo: 0 },
          { id: ids[4], nivel: 14, ramo: 1 },
          { id: ids[8], nivel: 10 }
        ],
        null
      );
      R.universo = u;
      R.profundidade = 7;
      iniciarMapa();
    }, u);
    // deixa a arte carregar e a abertura passar em tempo real
    await p.waitForTimeout(2500);
    await p.evaluate(() => {
      J.intro = null;
      J.deus = true;
      fechar();
      mudarQual(2);
      defPausado(true); // o laço do jogo para; daqui em diante os quadros são chamados pela régua
    });
    await p.waitForTimeout(300);
    // enche a horda e deixa o combate esquentar (reações, partículas, números)
    await p.evaluate(() => {
      const P = J.jogador;
      for (let i = 0; i < 260; i++) {
        spawnInimigo();
        const e = J.inimigos[J.inimigos.length - 1],
          a = Math.random() * Math.PI * 2,
          r = 60 + Math.random() * 380;
        e.x = P.x + Math.cos(a) * r;
        e.y = P.y + Math.sin(a) * r * 0.7;
      }
      for (let i = 0; i < 120; i++) tick(1 / 60);
    });
    if (cdp) await cdp.send("Profiler.start");
    const r = await p.evaluate(N => {
      const tl = [],
        dl = [];
      let nMax = 0;
      for (let i = 0; i < N; i++) {
        if ($("telaCartas").classList.contains("ativa")) fechar();
        // mantém a horda cheia durante a medida
        while (J.inimigos.filter(e => e.hp > 0).length < 240) spawnInimigo();
        const t0 = performance.now();
        tick(1 / 60);
        const t1 = performance.now();
        desenhar(1 / 60);
        const t2 = performance.now();
        tl.push(t1 - t0);
        dl.push(t2 - t1);
        nMax = Math.max(nMax, J.inimigos.length);
      }
      return { tl, dl, nMax, part: (J.particulas || []).length, vfx: (J.vfx || []).length };
    }, QUADROS);
    if (cdp) perfis.push((await cdp.send("Profiler.stop")).profile);
    const tot = r.tl.map((t, i) => t + r.dl[i]);
    saida.reinos[u] = {
      logica_p50: +pct(r.tl, 0.5).toFixed(2),
      logica_p95: +pct(r.tl, 0.95).toFixed(2),
      desenho_p50: +pct(r.dl, 0.5).toFixed(2),
      desenho_p95: +pct(r.dl, 0.95).toFixed(2),
      total_p95: +pct(tot, 0.95).toFixed(2),
      total_max: +Math.max(...tot).toFixed(2),
      inimigos: r.nMax
    };
    const x = saida.reinos[u];
    console.log(
      `${u.padEnd(14)} lógica ${x.logica_p50} / ${x.logica_p95} ms · desenho ${x.desenho_p50} / ${x.desenho_p95} ms · quadro p95 ${x.total_p95} ms, pior ${x.total_max} ms · ${x.inimigos} inimigos`
    );
    await p.evaluate(() => defPausado(false));
  }
  const todos = Object.values(saida.reinos);
  const med = k => +(todos.reduce((a, x) => a + x[k], 0) / todos.length).toFixed(2);
  saida.media = { logica_p50: med("logica_p50"), desenho_p50: med("desenho_p50"), total_p95: med("total_p95") };
  console.log(
    `média          lógica ${saida.media.logica_p50} ms · desenho ${saida.media.desenho_p50} ms · quadro p95 ${saida.media.total_p95} ms (p50 / p95)`
  );
  if (PERFIL) {
    // soma o tempo próprio de cada função em todos os reinos
    const soma = new Map();
    let total = 0;
    for (const pr of perfis) {
      const dt = {};
      pr.samples.forEach((id, i) => (dt[id] = (dt[id] || 0) + (pr.timeDeltas[i] || 0)));
      for (const n of pr.nodes) {
        const t = dt[n.id] || 0;
        total += t;
        const cf = n.callFrame,
          k = `${cf.functionName || "(anônima)"} ${cf.url.split("/").pop()}:${cf.lineNumber + 1}`;
        soma.set(k, (soma.get(k) || 0) + t);
      }
    }
    const top = [...soma.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30);
    console.log("\nfunções que mais gastam tempo (tempo próprio):");
    for (const [k, t] of top) console.log(`  ${((100 * t) / total).toFixed(1).padStart(5)}%  ${k}`);
    saida.perfil = top.map(([k, t]) => [k, +((100 * t) / total).toFixed(1)]);
  }
  if (erros.length) console.log("erros na página:", erros.slice(0, 5).join(" | "));
  saida.erros = erros.length;
  if (SAIDA) fs.writeFileSync(SAIDA, JSON.stringify(saida, null, 1));
  await b.close();
  s.close();
  process.exit(erros.length ? 1 : 0);
})();
