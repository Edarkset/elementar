// Elementar · diretor de horda (ritmo, ondas, ameaça) e contorno de leitura dos inimigos
import "./07d_estrutura.js"; // ordem de carga: o módulo anterior primeiro (docs/ARQUITETURA.md)
import {
  agendar,
  calcularSinergia,
  ctx,
  FONTE_TEXTO,
  FONTE_TITULO,
  H,
  HUD_BAIXO,
  J,
  MAPA_SEG,
  R,
  rnd,
  SIM,
  som,
  VH,
  VW,
  W
} from "./01_nucleo.js";
import { DIF, MOD, ondaCerco, particulas, spawnInimigo } from "./02_combate.js";
import { abismoEm, estruturaU, pecasPerto } from "./07d_estrutura.js";
import { evento } from "./08e_conquistas.js";
import { relatorioAmostra } from "./08i_relatorio.js";
import { perigo, telaCurta } from "./09b_chefes.js";
import { chao } from "./10_desenho.js";
// ================================================================ diretor de horda: ajusta o ritmo pelo que está acontecendo na tela
// Mede a cada meio segundo quantos inimigos estão na tela, quantos estão colados no jogador e a vida.
// Dominando: aumenta a densidade e solta ondas especiais. Afogado: segura os nascimentos para você respirar.
// A pressão-alvo cresce dentro de cada mapa e de um mapa para o outro (como no Vampire Survivors).
export function iniciarDiretor(): DiretorHorda {
  const d = { ajuste: 1, tick: 0, respiro: 0, tEvento: rnd(40, 55), alvo: 0, n: 0, perto: 0, vida: 1, eventos: 0, ameaca: 1, tCheia: 0 };
  J.diretor = d;
  d.alvo = alvoHorda();
  return d;
}
/** quantos inimigos a horda quer na tela agora (curva do mapa, sem o ajuste do diretor) */
export function alvoHorda() {
  const p = R.profundidade,
    u = Math.min(1, J.t / (MAPA_SEG * DIF.hordaSobe)),
    pico = picoHorda(p),
    // a horda não zera entre mapas: começa em parte do pico do mapa anterior (o vale entre um mapa e outro ficava longo demais)
    ini = Math.max(DIF.hordaIni + p * DIF.hordaIniProf, p > 0 ? DIF.hordaHerda * picoHorda(p - 1) : 0);
  return (ini + (pico - ini) * Math.pow(u, DIF.hordaCurva)) * (1 + MOD("horda"));
}
/** pico da horda no mapa de profundidade p */
export function picoHorda(p: number) {
  return Math.min(DIF.hordaMax, DIF.hordaPico + p * DIF.hordaPicoProf);
}
// ---------------------------------------------------------------- trilho do mapa: o mesmo roteiro em todo mapa (aprendível)
// ~70%: o Estouro, 15 s de enxame de inimigos fracos vindo de dois lados (fantasia de poder); últimos 20 s: aviso de "último trecho";
// chefe: uma escolta pequena a cada 13 s (a luta não acontece numa arena vazia, e continua dando cristais)
export function ritmoMapa(dt: number) {
  if (J.fim || J.intro) return;
  const P = J.jogador;
  if (!J.estouroFeito && !J.chefeVivo && J.t >= MAPA_SEG * DIF.estouroEm && J.t < MAPA_SEG - 16) {
    J.estouroFeito = true;
    // o enxame chega 1,5 s depois do aviso: dá tempo de ler e se posicionar (antes nascia no mesmo quadro)
    J.estouro = { t: DIF.estouroSeg + 1.5, a: Math.random() * Math.PI * 2, tick: 1.5 };
    // diz de onde vêm com setas (curto: cabe em retrato) e marca as 2 bordas por 1,5 s
    const SETA = ["→", "↘", "↓", "↙", "←", "↖", "↑", "↗"],
      seta = (a: number) => SETA[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
    avisar("Estouro!", `Fracos vindo de ${seta(J.estouro.a)} e ${seta(J.estouro.a + Math.PI)}`, "#ffb040");
    J.setas = J.setas || [];
    J.setas.push({ ang: J.estouro.a, vida: 1.5 }, { ang: J.estouro.a + Math.PI, vida: 1.5 });
    som("estouro");
  }
  const es = J.estouro;
  if (es) {
    es.t -= dt;
    es.tick -= dt;
    if (es.t <= 0 || J.chefeVivo) J.estouro = null;
    else if (es.tick <= 0) {
      es.tick = 0.5;
      const n = Math.ceil(DIF.estouroOnda * escalaOnda());
      for (let i = 0; i < n && J.inimigos.length < DIF.max; i++) {
        spawnInimigo(0);
        const e = J.inimigos[J.inimigos.length - 1],
          a = es.a + (i % 2 ? Math.PI : 0) + rnd(-0.35, 0.35),
          d = Math.max(VW, VH) * 0.58;
        e.x = P.x + Math.cos(a) * d;
        e.y = P.y + Math.sin(a) * d;
        if (e.elite) {
          // o spawn sorteia elite em 3,5%: no Estouro todos são fracos (desfaz vida, dano e tamanho de elite)
          e.max /= 7;
          e.dano /= 2;
          e.r /= 1.6;
          e.esc = 1;
          e.elite = false;
        }
        e.hp = e.max = e.max * DIF.estouroVida;
        e.xpF = (e.xpF || 1) * DIF.estouroXp;
        e.estouro = true;
        e.esc = (e.esc || 1) * 0.8; // menores: lê-se na hora que são os fracos do Estouro
      }
    }
  }
  if (!J.ultimoTrecho && !J.chefeVivo && J.t >= MAPA_SEG - 20 && J.t < MAPA_SEG) {
    J.ultimoTrecho = true;
    avisar("Último trecho!", "O chefe chega em 20 segundos", "#ffd34a");
  }
  const ch = J.chefeVivo;
  if (ch && ch.hp > 0) {
    J.tEscolta = (J.tEscolta ?? 4) - dt;
    if (J.tEscolta <= 0) {
      J.tEscolta = DIF.escoltaSeg;
      const n = Math.round(DIF.escolta * picoHorda(R.profundidade));
      for (let i = 0; i < n && J.inimigos.length < DIF.max; i++) {
        spawnInimigo(undefined, ch.el); // nasce já com o elemento do chefe (sprite e cor certos)
        J.inimigos[J.inimigos.length - 1].estouro = true;
      }
    }
  }
}
/** tamanho das ondas especiais em relação à horda do momento (onda de 20 numa horda de 40) */
export function escalaOnda() {
  return Math.max(0.35, Math.min(1.8, (J.diretor ? J.diretor.alvo : alvoHorda()) / 40));
}
// ameaça: quem passa muito tempo com a vida cheia apanha mais forte (até +60%); quando a vida cai, volta ao normal
// primeiro mapa da run: o dano recebido começa em 20% e chega ao normal em 80 s (antes, parado, a equipe caía em ~10 s)
export function inicioSuave() {
  return R && R.profundidade === 0 && !R.teste ? Math.min(1, 0.2 + J.t / 100) : 1;
}
export function ameacaDiretor() {
  return (J.diretor ? J.diretor.ameaca : 1) * inicioSuave();
}
// XP: o diretor não castiga quem joga bem. Antes, dominando, cada inimigo valia menos XP (o jogo escondia o progresso);
// agora quem domina ganha mais tela para limpar, e o XP de cada inimigo é o mesmo
export function fatorXPDiretor() {
  return 1;
}
/** inimigos que nascem por segundo agora: completa o que falta na tela para o alvo e repõe os que morrem; nada durante o
 * respiro, nem quando já há muitos chegando (logo além da borda) para não transbordar quando eles entrarem */
export function taxaSurgimento() {
  const d = J.diretor;
  if (!d || d.respiro > 0 || d.perto > d.alvo * DIF.hordaChegando) return 0;
  return DIF.hordaRepor + DIF.hordaEnche * Math.max(0, d.alvo - d.n);
}
export function contarTela() {
  const P = J.jogador;
  let n = 0,
    col = 0,
    perto = 0;
  for (const e of J.inimigos) {
    if (e.hp <= 0) continue;
    const dx = Math.abs(e.x - P.x),
      dy = Math.abs(e.y - P.y);
    if (dx < VW * 0.75 && dy < VH * 0.75) perto++;
    if (dx < VW / 2 && dy < VH / 2) {
      n++;
      if (dx < 40 && dy < 40) col++;
    }
  }
  return [n, col, perto];
}
export function atualizarDiretor(dt: number) {
  const d = J.diretor || iniciarDiretor();
  d.tick -= dt;
  if (d.tick <= 0) {
    d.tick = 0.5;
    const [n, col, perto] = contarTela(),
      vida = J.vida / J.vidaMax;
    d.n = n;
    d.perto = perto;
    d.vida = vida;
    relatorioAmostra(n, vida);
    if (col > 22 && vida < 0.45 && d.respiro <= 0) {
      d.respiro = 3;
    } // afogado: respiro curto
    // ajuste do diretor sobre a curva: quem domina (vida cheia por muito tempo) recebe até 30% a mais; quem está mal, 20% a menos
    const alvoAj = vida < 0.4 ? 0.8 : d.tCheia > 20 ? Math.min(1.3, 1 + (d.tCheia - 20) / 100) : 1;
    d.ajuste += (alvoAj - d.ajuste) * 0.05;
    d.alvo = alvoHorda() * d.ajuste;
    d.tCheia = vida > 0.8 ? d.tCheia + 0.5 : Math.max(0, d.tCheia - 1.5);
    // ameaça limitada a +25% (era +60%): a dificuldade vem da curva visível do mapa, não de um castigo escondido
    // no fim da Jornada (mapas 7-9) o teto sobe para +35%, só para quem domina: quem está mal não sente nada.
    // O jogador vê: o chip "Horda furiosa" aparece enquanto a ameaça está acima de +10%
    const alvoA =
      vida < 0.55
        ? 1
        : R.profundidade >= 6
          ? d.tCheia > 15 // só para quem domina (vida cheia há mais de 15 s): quem está apertado não sente
            ? 1 + Math.min(0.35, (d.tCheia - 15) / 40 + (R.profundidade - 3) * 0.03)
            : 1
          : 1 + Math.min(0.15, Math.max(0, d.tCheia - 15) / 60 + Math.max(0, R.profundidade - 3) * 0.02); // mapas 1-6 como antes
    d.ameaca += (alvoA - d.ameaca) * 0.15;
    const furiosa = d.ameaca > 1.1;
    if (furiosa !== !!J.furiosa && !SIM.ativo) {
      J.furiosa = furiosa;
      calcularSinergia(); // o chip "Horda furiosa" sai de calcularSinergia (que reescreve os chips a cada nível)
    }
  }
  if (d.respiro > 0) d.respiro -= dt;
  d.tEvento -= dt;
  if (d.tEvento <= 0 && !J.chefeVivo && !J.estouro && J.t >= (R.profundidade === 0 ? 45 : 30)) {
    if (d.vida > 0.5 && d.n < d.alvo * 1.2) {
      eventoHorda();
      d.eventos++;
      d.tEvento = rnd(38, 55) - Math.min(15, R.profundidade * 3);
    } else d.tEvento = 8;
  }
}
export function avisar(txt: string, sub: string, cor?: string) {
  J.aviso = { txt, sub: sub || "", vida: 2.2, cor: cor || "#ff8a6a" };
}
// lugar bom para um objeto do cenário: fora do abismo (com folga), de lagos, de praças e de construções
export function lugarDeObjeto(x: number, y: number, m: number) {
  if (!estruturaU() || !J.cena) return true;
  if (abismoEm(x, y, m)) return false;
  for (const f of pecasPerto(x, y)) {
    if (f.tipo === "abismo") continue;
    const dx = (x - f.x) / (f.rx + m),
      dy = (y - f.y) / (f.ry + m);
    if (dx * dx + dy * dy < 1) return false;
  }
  return true;
}
export function lugarLivre(x: number, y: number) {
  return !(estruturaU() && J.cena && abismoEm(x, y, 6));
}
export function eventoHorda() {
  evento("onda");
  const P = J.jogador,
    prof = R.profundidade,
    escala = escalaOnda();
  /** tipo de onda e peso no sorteio */
  const opcoes: [string, number][] = [
    ["cerco", 3],
    ["enxame", 3],
    ["elites", prof >= 1 ? 2 : 1],
    ["emboscada", 2]
  ];
  let tot = 0;
  for (const [, p] of opcoes) tot += p;
  let s = Math.random() * tot,
    tipo = "cerco";
  for (const [t, p] of opcoes) {
    s -= p;
    if (s <= 0) {
      tipo = t;
      break;
    }
  }
  if (tipo === "cerco") {
    ondaCerco();
    avisar("Cerco!", "eles fecham o anel: abra caminho");
    return;
  }
  if (tipo === "enxame") {
    const a = Math.random() * Math.PI * 2,
      ux = Math.cos(a),
      uy = Math.sin(a),
      n = Math.min(40, Math.round(16 * escala));
    avisar("Enxame!", "uma onda rápida vem de um lado");
    J.setas = J.setas || [];
    J.setas.push({ ang: a, vida: 1.4 });
    agendar(1.2, () => {
      if (!J || J.fim) return;
      const P = J.jogador,
        dist = Math.max(VW, VH) * 0.62;
      for (let i = 0; i < n; i++) {
        if (J.inimigos.length >= DIF.max) break;
        spawnInimigo(0);
        const e = J.inimigos[J.inimigos.length - 1],
          lat = ((i % 8) - 3.5) * 12,
          fila = Math.floor(i / 8) * 14;
        e.x = P.x + ux * (dist + fila) - uy * lat;
        e.y = P.y + uy * (dist + fila) + ux * lat;
        e.v *= 1.3;
        e.surgindo = 0;
      }
    });
    return;
  }
  if (tipo === "elites") {
    const a = Math.random() * Math.PI * 2,
      ne = Math.min(4, 2 + Math.floor(prof / 2)),
      dist = Math.max(VW, VH) * 0.55;
    avisar("Elites!", "monstros fortes chegando juntos", "#ffd34a");
    J.setas = J.setas || [];
    J.setas.push({ ang: a, vida: 1.4 });
    agendar(1.0, () => {
      if (!J || J.fim) return;
      const P = J.jogador;
      for (let i = 0; i < ne + 6; i++) {
        if (J.inimigos.length >= DIF.max) break; // como o Enxame e a Emboscada: a onda respeita o limite da horda
        spawnInimigo(i < ne ? 2 : Math.floor(Math.random() * 2));
        const e = J.inimigos[J.inimigos.length - 1],
          lat = (i - (ne + 6) / 2) * 10;
        e.x = P.x + Math.cos(a) * dist - Math.sin(a) * lat;
        e.y = P.y + Math.sin(a) * dist + Math.cos(a) * lat;
        e.surgindo = 0;
        if (i < ne) {
          e.daOnda = true;
          if (!e.elite) {
            e.elite = true;
            e.max *= 6;
            e.hp = e.max;
            e.escAlvo = 1.2;
            e.r *= 1.3;
            e.virouElite = 0.6;
            particulas(e.x, e.y, "#ffd34a", 8, 40);
          }
        }
      }
    }); /* elites das ondas soltam item com menos frequência */
    return;
  }
  // emboscada: brotam do chão em volta, cada um anunciado por uma marca
  const n = Math.min(16, Math.round(8 * escala));
  avisar("Emboscada!", "eles brotam do chão em volta de você", "#c8b890");
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.4,
      r = rnd(48, 80),
      x = P.x + Math.cos(a) * r,
      y = P.y + Math.sin(a) * r;
    if (!lugarLivre(x, y)) continue;
    perigo({
      tipo: "circ",
      x,
      y,
      r: 6,
      t: 0.9,
      cor: "#c8b890",
      fim: () => {
        if (!J || J.fim || J.inimigos.length >= DIF.max) return;
        spawnInimigo();
        const e = J.inimigos[J.inimigos.length - 1];
        e.x = x;
        e.y = y;
        e.surgindo = 0.45;
      }
    });
  }
}
export function atualizarAvisos(dt: number) {
  if (J.aviso) {
    J.aviso.vida -= dt;
    if (J.aviso.vida <= 0) J.aviso = null;
  }
  if (J.setas) {
    for (const s of J.setas) s.vida -= dt;
    J.setas = J.setas.filter(s => s.vida > 0);
  }
}
export function desenharAvisos() {
  if (J.aviso && !(J.chefeVivo && J.chefeVivo.hp > 0)) {
    // mesma letra do anúncio do chefe (fonte de título com contorno fechado, linha de baixo na de texto). No celular deitado o alto fica para
    // o HUD e o meio para o herói: o aviso vai para o lugar do anúncio, embaixo no centro (com um anúncio na tela, logo acima dele)
    const a = J.aviso,
      y = telaCurta() ? H - 74 - (J.anuncio ? 70 : 0) : Math.max(Math.round(H * 0.2) + 46, HUD_BAIXO + 30) + (J.conqAtual ? 60 : 0);
    ctx.globalAlpha = Math.min(1, a.vida * 1.5);
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(18,14,26,.92)";
    ctx.font = `800 20px ${FONTE_TITULO}`;
    ctx.lineWidth = 5;
    ctx.strokeText(a.txt, W / 2, y);
    ctx.fillStyle = a.cor;
    ctx.fillText(a.txt, W / 2, y);
    if (a.sub) {
      ctx.font = `700 13px ${FONTE_TEXTO}`;
      ctx.lineWidth = 3.5;
      ctx.strokeText(a.sub, W / 2, y + 19);
      ctx.fillStyle = "#f2e7c9";
      ctx.fillText(a.sub, W / 2, y + 19);
    }
    ctx.globalAlpha = 1;
  }
  if (J.setas)
    for (const s of J.setas) {
      const r = Math.min(W, H) * 0.44,
        x = W / 2 + Math.cos(s.ang) * r,
        y = H / 2 + Math.sin(s.ang) * r * 1.4,
        p = 0.6 + 0.4 * Math.sin(J.t * 14);
      ctx.globalAlpha = Math.min(1, s.vida * 2) * p;
      ctx.fillStyle = "#ff8a6a";
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(s.ang) * 16, y - Math.sin(s.ang) * 16);
      ctx.lineTo(x + Math.cos(s.ang + 2.4) * 12, y + Math.sin(s.ang + 2.4) * 12);
      ctx.lineTo(x + Math.cos(s.ang - 2.4) * 12, y + Math.sin(s.ang - 2.4) * 12);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
}

// ---------------------------------------------------------------- leitura: contorno automático quando o inimigo se confunde com o chão
export const LUM_SPR = new WeakMap();
export function luminancia(r: number, g: number, b: number) {
  const f = (c: number) => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
export function lumMedia(cv: HTMLCanvasElement, passo: number) {
  try {
    const d = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data;
    let r = 0,
      g = 0,
      b = 0,
      n = 0;
    for (let i = 0; i < d.length; i += 4 * (passo || 1)) {
      if (d[i + 3] < 128) continue;
      r += d[i];
      g += d[i + 1];
      b += d[i + 2];
      n++;
    }
    return n ? luminancia(r / n, g / n, b / n) : 0.2;
  } catch (err) {
    return 0.2;
  }
}
export function lumChao() {
  if (!chao || !chao.cv) return 0.2;
  if (chao.lum == null) chao.lum = lumMedia(chao.cv, 7);
  return chao.lum;
}
export function lumSprite(spr: HTMLCanvasElement) {
  let L = LUM_SPR.get(spr);
  if (L == null) {
    L = lumMedia(spr, 1);
    LUM_SPR.set(spr, L);
  }
  return L;
}
// devolve a cor do contorno (claro em chão escuro, escuro em chão claro) ou null quando o contraste já é bom
export function contornoLeitura(spr: HTMLCanvasElement) {
  const Lc = lumChao(),
    Ls = lumSprite(spr),
    c = (Math.max(Lc, Ls) + 0.05) / (Math.min(Lc, Ls) + 0.05);
  if (c >= 1.9) return null;
  return Lc < 0.3 ? "#f2e7c9" : "#140f1c";
}
