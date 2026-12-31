// Bot do Elementar: joga sozinho dentro da página, acelerado, e devolve estatísticas da run.
// Uso (no console ou via Playwright):  await ElementarBot.rodar({semente:1, maxMapas:12, dif:{vida:1.5,dano:1.55}})
// Escolhas de cartas são aleatórias (com semente): serve como teste A/B das opções.
(function () {
  function rng(s) {
    let h = s >>> 0 || 1;
    return () => {
      h += 0x6d2b79f5;
      let t = h;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const cartaVisivel = () => document.getElementById("telaCartas").classList.contains("ativa");
  // política "sinergia": a carta mais valiosa (dourada, depois a raridade mais alta); "aleatoria": qualquer uma.
  // Comparar as duas mede se as escolhas importam (quem escolhe bem precisa vencer bem mais)
  const RANK = { comum: 0, incomum: 1, raro: 2, epico: 3, lendario: 4 };
  const valor = b => {
    const rar = [...b.classList].find(c => c.startsWith("r-"));
    // prévia da build (verde = abre reação ou sinergia, vermelho = perde): desempata cartas da mesma raridade
    const prev = b.querySelectorAll(".prev .bom").length * 0.6 - b.querySelectorAll(".prev .ruim").length * 0.6;
    return (b.classList.contains("dourada") ? 10 : 0) + (RANK[rar ? rar.slice(2) : "comum"] || 0) + Math.max(-1.5, Math.min(1.5, prev));
  };
  function escolherCarta(r, log, cfg, cartas) {
    const titulo = document.getElementById("cartasTitulo").textContent;
    let bs = [...document.querySelectorAll("#cartas button.carta:not([disabled])")].filter(
      b => !/^(Voltar|Ver equipe)/.test(b.querySelector("b")?.textContent || "")
    );
    if (titulo === "Pausado") {
      bs[0].click();
      return;
    }
    // evita botões de "manter"/telas de gestão que só reabrem a mesma tela
    if (!bs.length) {
      const rod = [...document.querySelectorAll("#cartasRodape button:not([disabled])")];
      if (rod.length) {
        rod[0].click();
        return;
      }
      document.getElementById("telaCartas").classList.remove("ativa");
      pausado = false;
      return;
    }
    let b = bs[Math.floor(r() * bs.length)];
    if (cfg.politica === "sinergia") {
      const m = Math.max(...bs.map(valor)),
        melhores = bs.filter(x => valor(x) === m);
      b = melhores[Math.floor(r() * melhores.length)];
    }
    const nome = x => x.querySelector("b")?.textContent || "";
    log.push(titulo + " → " + nome(b));
    // registro de toda tela de cartas: o que foi oferecido, o que foi escolhido e quando (ritmo entre telas)
    if (J && !/^Pausado/.test(titulo))
      cartas.push({
        mapa: R.profundidade + (J.fim ? 0 : 1), // depois do chefe o mapa já contou (as telas pós-chefe são do mapa que acabou)
        t: +J.t.toFixed(1),
        tela: titulo.replace(/\d+/g, "#"),
        oferta: bs.map(nome),
        escolha: nome(b)
      });
    b.click();
  }
  function entrada(r) {
    // foge do que está perto (peso cresce rápido abaixo de 45 px) e, no resto do tempo, vai atrás de cristais, ovos e filhotes
    const P = J.jogador,
      RR = 45;
    let fx = 0,
      fy = 0,
      perto = 1e9;
    for (const e of J.inimigos) {
      if (e.hp <= 0) continue;
      const dx = P.x - e.x,
        dy = P.y - e.y,
        d = Math.hypot(dx, dy) + 0.01,
        alc = RR + (e.chefe ? 25 : e.mini ? 12 : 0) + (e.r || 0);
      perto = Math.min(perto, d - (e.r || 0));
      if (d < alc) {
        const q = (alc - d) / alc;
        fx += (dx / d) * q * q * (e.chefe ? 2 : 1);
        fy += (dy / d) * q * q * (e.chefe ? 2 : 1);
      }
    }
    for (const b of J.balas || []) {
      const dx = P.x - b.x,
        dy = P.y - b.y,
        d = Math.hypot(dx, dy) + 0.01;
      if (d < 30) {
        const q = (30 - d) / 30;
        fx += (dx / d) * q * 1.5;
        fy += (dy / d) * q * 1.5;
      }
    }
    for (const z of J.perigos || []) {
      const dx = P.x - z.x,
        dy = P.y - z.y,
        d = Math.hypot(dx, dy) + 0.01,
        rr = (z.r || 20) + 10;
      if (d < rr) {
        fx += (dx / d) * 1.2;
        fy += (dy / d) * 1.2;
      }
    }
    const alvos = [...J.gemas, ...J.ovosMapa, ...J.selvagens];
    let g = null,
      gd = 1e12;
    for (const o of alvos) {
      const d = (o.x - P.x) ** 2 + (o.y - P.y) ** 2;
      if (d < gd) {
        gd = d;
        g = o;
      }
    }
    if (g) {
      const d = Math.sqrt(gd) + 0.01;
      fx += ((g.x - P.x) / d) * 0.45;
      fy += ((g.y - P.y) / d) * 0.45;
    } else {
      const a = J.t * 0.35;
      fx += Math.cos(a) * 0.3;
      fy += Math.sin(a) * 0.3;
    }
    const m = Math.hypot(fx, fy) || 1;
    // critério segura o Combinado até a Cadeia ter 2 reações (Detonação), ou no máximo 8 s depois de pronto
    if (J.comb > 0) J.tCombPronto = null;
    else if (J.tCombPronto == null) J.tCombPronto = J.t;
    const segurar = cfgAtual.politica === "sinergia" && reacoesNaCadeia() < 2 && J.t - J.tCombPronto < 8;
    return { x: fx / m, y: fy / m, esquivar: perto < 8, despertar: J.ult >= 100, combinado: J.comb <= 0 && !segurar };
  }
  let cfgAtual = {};
  async function rodar(cfg) {
    cfgAtual = cfg;
    cfg = Object.assign({ semente: 1, maxMapas: 12, maxSeg: 3600, dif: null, passo: 1 / 30 }, cfg || {});
    const r = rng(cfg.semente);
    const rOrig = Math.random,
      gerador = rng(cfg.semente * 7919 + 13);
    let sorteios = 0;
    const semeado = () => {
      sorteios++;
      return gerador();
    };
    Math.random = semeado;
    // rastro (cfg.rastro): uma linha por segundo de jogo com o estado resumido. Duas execuções da mesma semente devem dar o mesmo rastro;
    // a primeira linha diferente mostra quando (e em que número) a partida deixou de ser a mesma
    const rastro = cfg.rastro ? [] : null;
    let nRastro = 0;
    const lupa = [];
    SIM.ativo = true;
    SIM.semArte = true;
    SIM.entrada = () => entrada(r);
    let morreu = false;
    SIM.aoDerrota = () => {
      morreu = true;
    };
    if (cfg.dif) Object.assign(DIF, cfg.dif);
    const log = [],
      cartas = [];
    document.getElementById("telaMenu").classList.remove("ativa");
    const pac =
      cfg.pacto ||
      (() => {
        const els = [...ELS].sort(() => r() - 0.5);
        return els.slice(0, r() < 0.5 ? 2 : 3);
      })();
    const pool = META.liberados.filter(id => pac.includes(LINHA[id].elemento));
    const ini = cfg.inicial || pool[Math.floor(r() * pool.length)];
    novaRun(pac, ini);
    if (cfg.universo) R.universo = cfg.universo; // --universo: o primeiro mapa é este reino (para medir um chefe isolado)
    iniciarMapa();
    rodando = false; // o laço de desenho fica parado; o bot avança o tempo
    let tSim = 0;
    const vidaMin = [];
    let trocas = 0,
      vm = 1,
      profAnt = 0;
    // medidas da horda por mapa: inimigos na tela (média e pico), abates, tempo com a vida baixa e tempo com a tela quase vazia
    const horda = [];
    let am = null,
      cont = 0;
    const novaAm = () => ({
      mapa: R.profundidade + 1,
      n: 0,
      somaTela: 0,
      picoTela: 0,
      picoTotal: 0,
      baixa: 0,
      vazia: 0,
      abates0: R.abates,
      nivel0: J ? J.nivel : 1,
      rec0: R.st.recContato + R.st.recBala,
      // curva dentro do mapa: inimigos na tela por faixa de tempo (0-15 s, 15-30, 30-60, 60-90, 90 até o chefe)
      curvaSoma: [0, 0, 0, 0, 0],
      curvaN: [0, 0, 0, 0, 0]
    });
    const fechaAm = () => {
      if (!am || !am.n) return;
      horda.push({
        mapa: am.mapa,
        tela: +(am.somaTela / am.n).toFixed(1),
        picoTela: am.picoTela,
        tPico: am.tPico,
        picoTotal: am.picoTotal,
        abates: R.abates - am.abates0,
        niveis: (J ? J.nivel : am.nivel0) - am.nivel0,
        vidaBaixa: +(am.baixa / am.n).toFixed(3),
        telaVazia: +(am.vazia / am.n).toFixed(3),
        seg: Math.round(am.n * 0.5),
        curva: am.curvaSoma.map((v, i) => (am.curvaN[i] ? +(v / am.curvaN[i]).toFixed(1) : null))
      });
    };
    am = novaAm();
    while (!morreu && R.profundidade < cfg.maxMapas && tSim < cfg.maxSeg) {
      for (let k = 0; k < 300; k++) {
        if (cartaVisivel()) {
          escolherCarta(r, log, cfg, cartas);
          continue;
        }
        if (pausado) {
          pausado = false;
        }
        if (!J) break;
        tick(cfg.passo);
        tSim += cfg.passo;
        if (J && J.vidaMax > 0) vm = Math.min(vm, J.vida / J.vidaMax);
        if (R.profundidade !== profAnt) {
          vidaMin.push(+vm.toFixed(2));
          vm = 1;
          profAnt = R.profundidade;
          fechaAm();
          am = novaAm();
          // robô com critério usa a reserva: no começo do mapa, o monstro de raridade maior entra no lugar do de menor
          // (o Selo guarda nível e poderes; trocar é ganho puro). O robô do acaso não mexe na equipe.
          // o robô do acaso também usa a reserva, ao acaso (metade das vezes, um Selo sorteado): senão o placar
          // media "usar a reserva" e não "escolher bem as cartas"
          if (cfg.politica !== "sinergia" && R.reserva.length && r() < 0.5) {
            const sel = R.selos.map((s, i) => ({ s, i })).filter(x => x.s.mon);
            if (sel.length) {
              trocar(sel[Math.floor(r() * sel.length)].i, Math.floor(r() * R.reserva.length));
              trocas++;
            }
          }
          if (cfg.politica === "sinergia" && R.reserva.length) {
            const RB = { comum: 1, incomum: 1.04, raro: 1.08, epico: 1.14, lendario: 1.22 };
            for (let n = 0; n < 3; n++) {
              const sel = R.selos.map((s, i) => ({ s, i })).filter(x => x.s.mon);
              if (!sel.length) break;
              const pior = sel.reduce((m, x) => (RB[x.s.mon.rar] < RB[m.s.mon.rar] ? x : m), sel[0]);
              let ri = -1;
              R.reserva.forEach((m, i) => {
                if (RB[m.rar] > RB[pior.s.mon.rar] && (ri < 0 || RB[m.rar] > RB[R.reserva[ri].rar])) ri = i;
              });
              if (ri < 0) break;
              trocar(pior.i, ri);
              trocas++;
            }
          }
        }
        // lupa (cfg.lupa={mapa,t0,t1}): estado completo a cada passo num trecho curto, para achar o que mudou primeiro entre duas execuções
        if (cfg.lupa && J && R.profundidade === cfg.lupa.mapa && J.t >= cfg.lupa.t0 && J.t <= cfg.lupa.t1) {
          const f = v => (typeof v === "number" ? +v.toFixed(3) : v);
          lupa.push({
            t: f(J.t),
            s: sorteios,
            P: [f(J.jogador.x), f(J.jogador.y), f(J.vida)],
            ini: J.inimigos.map(e => [e.tipo, f(e.x), f(e.y), f(e.hp), (e.def && e.def.nome) || "", e.tam || 0, f(e.v)].join("|")),
            props: (J.cena ? J.cena.lista : []).map(q => [q.tipo, f(q.x), f(q.y), f(q.hp), q.morto ? 1 : 0, f(q.r), q.esc].join("|")),
            selos: R.selos.filter(x => x.mon).map(x => [x.mon.id, f(x.x), f(x.y), f(x.cd), f(x.cd1), f(x.cd2)].join("|")),
            proj: J.proj.map(q => [f(q.x), f(q.y), f(q.dano)].join("|")),
            crias: J.crias.map(q => [f(q.x), f(q.y)].join("|")),
            zonas: J.zonas.map(q => [q.tipo, f(q.x), f(q.y)].join("|")),
            balas: J.balas.length,
            perigos: (J.perigos || []).length,
            gemas: J.gemas.length,
            solo: J.solo.size
          });
        }
        if (rastro && J && ++nRastro % 30 === 0 && rastro.length < cfg.rastro) {
          let sx = 0,
            sh = 0;
          for (const e of J.inimigos) {
            sx += e.x + e.y;
            sh += e.hp === Infinity ? 0 : e.hp;
          }
          rastro.push(
            [
              R.profundidade,
              +J.t.toFixed(2),
              sorteios,
              J.inimigos.length,
              Math.round(sx * 10),
              Math.round(sh),
              Math.round(J.jogador.x * 100),
              Math.round(J.vida * 10),
              J.nivel,
              J.gemas.length,
              J.proj.length,
              J.parts.length,
              J.cena ? J.cena.lista.length : -1
            ].join(" ")
          );
        }
        if (J && ++cont % 15 === 0 && !J.fim && !J.intro) {
          const P = J.jogador;
          let n = 0;
          for (const e of J.inimigos) {
            if (e.hp > 0 && Math.abs(e.x - P.x) < VW / 2 && Math.abs(e.y - P.y) < VH / 2) n++;
          }
          am.n++;
          am.somaTela += n;
          const faixa = J.t < 15 ? 0 : J.t < 30 ? 1 : J.t < 60 ? 2 : J.t < 90 ? 3 : 4;
          am.curvaSoma[faixa] += n;
          am.curvaN[faixa]++;
          if (n > am.picoTela)
            am.tPico =
              Math.round(J.t) + (J.chefeVivo ? " chefe" : "") + (J.diretor && J.diretor.eventos ? " ondas" + J.diretor.eventos : "");
          am.picoTela = Math.max(am.picoTela, n);
          am.picoTotal = Math.max(am.picoTotal, J.inimigos.length);
          if (J.vida / J.vidaMax < 0.35) am.baixa++;
          if (n < 6 && !J.chefeVivo) am.vazia++;
        }
        if (J.vida <= 0 && !morreu) {
          /* derrota() chama SIM.aoDerrota */
        }
        if (morreu || R.profundidade >= cfg.maxMapas) break;
      }
      // Partida reproduzível: enquanto o navegador respira, (1) o laço normal do jogo fica parado (iniciarMapa religa "rodando" a cada mapa,
      // e um quadro extra em tempo real mudava a partida) e (2) o acaso da semente fica guardado, para que cargas de imagem e avisos
      // não gastem números dela. Sem isso a mesma semente repetia o primeiro mapa e depois divergia
      rodando = false;
      Math.random = rOrig;
      await new Promise(ok => setTimeout(ok, 0));
      Math.random = semeado;
      rodando = false;
    }
    Math.random = rOrig;
    SIM.ativo = false;
    SIM.semArte = false;
    SIM.entrada = null;
    SIM.aoDerrota = null;
    fechaAm();
    const st = R.st;
    return {
      semente: cfg.semente,
      trocas,
      pacto: pac,
      inicial: ini,
      profundidade: R.profundidade,
      morreu,
      tempo: Math.round(tSim),
      nivel: J ? J.nivel : 0,
      mapas: st.mapas,
      vidaMin,
      porFonte: st.porFonte || null,
      reliquias: R.reliquias.slice(),
      equipe: ativos().map(s => ({
        id: s.mon.id,
        classe: L(s).classe,
        el: elementoDe(s),
        est: estBase(s),
        nivel: s.nivel,
        ramo: s.mon.ramo,
        rar: s.mon.rar
      })),
      horda,
      rastro,
      lupa: cfg.lupa ? lupa : undefined,
      sorteios,
      abates: R.abates,
      recContato: Math.round(st.recContato),
      recBala: Math.round(st.recBala),
      reacoes: st.reacoes,
      escolhas: log.slice(-400),
      cartas,
      politica: cfg.politica || "aleatoria",
      vidaFinal: J ? +(J.vida / J.vidaMax).toFixed(2) : 0,
      mapaMorte: morreu ? R.profundidade + 1 : null,
      tNoMapaMorte: morreu && J ? Math.round(J.t) : null,
      // árvore de poderes: níveis de Talismã somados, Despertos e Uniões conquistados na run
      talismas: Object.values(R.talismas || {}).reduce((a, b) => a + b, 0),
      despertos: R.st.despertos || 0,
      unioes: R.st.unioes || 0,
      // Poder do Elemento: níveis escolhidos na run e de quais elementos
      elementais: R.st.elementais || 0,
      elementos: Object.assign({}, R.elementais || {})
    };
  }
  window.ElementarBot = { rodar };
})();
