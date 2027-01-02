// Elementar · luz: tom de cada universo, crepúsculo, escuridão com poças de luz e sombras
import "./08f_lendas.js"; // ordem de carga: o módulo anterior primeiro (docs/ARQUITETURA.md)
import { ativos, baseHi, COR, ctx, elementoDe, H, J, lg, MAPA_SEG, mistura, R, S, SIM, tom, UNIV, VH, VW, W } from "./01_nucleo.js";
import { efeitosReduzidos } from "./02_combate.js";
import { CEL, hash2, pontilhar } from "./04_ambiente.js";
import { QUAL } from "./06_loop.js";
import { bolhaCor } from "./07_cenario.js";
import { nuvensEm } from "./07b_cenario_desenho.js";
import { lumChao } from "./08_horda.js";
import { VFX_EL } from "./08b_efeitos.js";
import { passiva } from "./08f_lendas.js";
import { emissivoNoMapaLuz, luzesVivas } from "./08l_cenario_vivo.js";
// ================================================================ luz: tom de cada universo, crepúsculo do fim do mapa e luzes que vêm dos poderes
export function luzFlash(x: number, y: number, cor: string, r: number, dur: number) {
  J.flashes = J.flashes || [];
  if (J.flashes.length > 40) {
    // cheio: sai o MENOR clarão (antes saía o mais antigo, e o clarão grande do Combinado sumia no meio da horda)
    let m = 0;
    for (let k = 1; k < J.flashes.length; k++) if (J.flashes[k].r < J.flashes[m].r) m = k;
    J.flashes.splice(m, 1);
  }
  J.flashes.push({ x, y, cor, r, t: 0, max: dur || 0.3 });
}
export function atualizarLuz(dt: number) {
  if (J.flashes) {
    for (const f of J.flashes) f.t += dt;
    J.flashes = J.flashes.filter(f => f.t < f.max);
  }
}
// ---------------------------------------------------------------- escuridão com poças de luz e sombras projetadas
// quanto o mapa escurece: noite bem mais, dia só um pouco; o fim do mapa e o chefe puxam para o crepúsculo
export function crepusculo() {
  return J.chefeVivo ? 1 : Math.max(0, Math.min(1, (J.t - MAPA_SEG * 0.6) / (MAPA_SEG * 0.4)));
}
export function nivelEscuro() {
  const u = UNIV[R.universo],
    L = u && u.luz;
  const c = crepusculo();
  if (!L) return 0.1 + c * 0.15;
  return pisoEscuroK() * Math.min(0.6, (L.noite ? 0.34 : 0.1) + c * (L.noite ? 0.1 : 0.2));
} /* noite mais clara: no celular os mapas noturnos ficavam escuros demais para ler */
// piso que já é escuro (reinos noturnos têm piso com brilho de 3% a 5%): a cor da noite e a sombra do mapa pesam menos,
// senão as três camadas juntas deixavam a tela quase preta no celular
export function pisoEscuroK() {
  const l = typeof lumChao === "function" ? lumChao() : 0.2;
  return l < 0.08 ? 0.5 : l < 0.15 ? 0.7 : 1;
}
// ---------------------------------------------------------------- lista única de luzes do quadro
// Cada fonte de luz do mundo entra uma vez por quadro nesta lista, e todo mundo que precisa de luz lê dela: a escuridão
// (furos no mapa de luz), o brilho colorido (luz ambiente), a direção das sombras e o contorno de luz dos personagens.
// Antes a escuridão e o brilho varriam as mesmas listas duas vezes, cada uma com as suas regras.
//   r/forca: poça de luz na escuridão · cor/rc/fc: brilho colorido somado (cor "" = sem brilho)
//   bl: quanto entra no brilho (bloom) — só o que brilha de verdade (projétil, clarão, fogo, tocha)
//   dom: quanto a luz manda na sombra e no contorno dos personagens (0 = não manda) · quem: o dono (não ilumina a si mesmo)
export type Luz = {
  x: number;
  y: number;
  r: number;
  forca: number;
  cor: string;
  rc: number;
  fc: number;
  dom: number;
  bl: number;
  quem: unknown;
};
const LUZES: Luz[] = [];
export let nLuzes = 0;
let luzJ: unknown = null,
  luzT = -1,
  luzQ = -1;
function novaLuz(x: number, y: number, r: number, forca: number, cor: string, rc: number, fc: number, dom: number, bl = 0, quem?: unknown) {
  let l = LUZES[nLuzes];
  if (!l) l = LUZES[nLuzes] = { x: 0, y: 0, r: 0, forca: 0, cor: "", rc: 0, fc: 0, dom: 0, bl: 0, quem: null };
  nLuzes++;
  l.x = x;
  l.y = y;
  l.r = r;
  l.forca = forca;
  l.cor = cor;
  l.rc = rc;
  l.fc = fc;
  l.dom = dom;
  l.bl = bl;
  l.quem = quem ?? null;
}
// tremulação de tocha: duas ondas fora de fase (sem sorteio: o mesmo quadro sempre dá a mesma luz); efeitos reduzidos quase param
function tremor2(x: number, y: number, amp: number) {
  const t = J.t || 0,
    k = efeitosReduzidos() ? 0.25 : 1;
  return 1 + amp * k * (0.6 * Math.sin(t * 11 + x * 0.37) + 0.4 * Math.sin(t * 23.7 + y * 0.53));
}
/** as luzes do quadro (montadas uma vez; quem pedir de novo no mesmo quadro recebe a mesma lista) */
export function luzesDoQuadro(): Luz[] {
  if (luzJ === J && luzT === J.t && luzQ === QUAL) return LUZES;
  luzJ = J;
  luzT = J.t;
  luzQ = QUAL;
  nLuzes = 0;
  const L = (UNIV[R.universo] || {}).luz || {},
    P = J.jogador;
  // herói: a poça larga e o miolo; à noite também um brilho quente
  novaLuz(P.x, P.y, 78, 1, L.noite ? "#ffe0b0" : "", 46, 0.22, 0, 0, P);
  novaLuz(P.x, P.y, 40, 0.6, "", 0, 0, 0, 0, P);
  // equipe: a luz do elemento de cada monstro
  for (const s of ativos()) if (s.x != null) novaLuz(s.x, s.y + 1, 44, 0.75, COR[elementoDe(s)] || "#ffffff", 20, 0.28, 0.3, 0, s);
  let n = 0;
  for (const p of J.proj) {
    if (++n > 30) break;
    const v = VFX_EL[p.el] || VFX_EL.luz,
      gr = p.alvo || p.explode;
    novaLuz(p.x, p.y, gr ? 26 : 16, 0.55, v.c1, gr ? 14 : 9, 0.35, gr ? 0.7 : 0.45, 1);
  }
  for (const f of J.flashes || []) {
    const q = f.t / f.max;
    novaLuz(f.x, f.y, f.r * 1.2, (1 - q) * 0.9, f.cor, f.r * (0.5 + q * 0.5), (1 - q) * 0.4, (1 - q) * 1.2, 0.6);
  }
  for (const f of J.efeitos) novaLuz(f.x, f.y, (f.r || 20) * 1.3, (f.vida / f.max) * 0.6, "", 0, 0, 0);
  n = 0;
  for (const g2 of J.gemas) {
    if (++n > 40) break;
    novaLuz(g2.x, g2.y, 7, 0.35, "", 0, 0, 0);
  }
  for (const b of J.baus || []) novaLuz(b.x, b.y, 40, 0.9, "", 0, 0, 0.2);
  for (const m of J.moedas || []) novaLuz(m.x, m.y, 8, 0.5, "", 0, 0, 0);
  if (J.cena) {
    for (const p of J.cena.lista) {
      if (p.morto) continue;
      if (p.queima > 0) {
        const k = tremor2(p.x, p.y, 0.12);
        novaLuz(p.x, p.y - 4, 55 * k, 0.9, "#ff9a50", 30 * k, 0.4 * k, 1, 1, p);
      } else if (p.tipo === "luz") {
        // tochas e braseiros: tremulam
        const k = tremor2(p.x, p.y, 0.07);
        novaLuz(p.x, p.y - 10, 70 * k, 0.85, "#ffc880", 36 * k, 0.35 * (0.9 + 0.1 * k), 1, 0.8, p);
      } else if (p.tipo === "cristal") novaLuz(p.x, p.y - 6, 26, 0.4, J.cena.kit.cristal || "#c8f0ff", 18, 0.2, 0.3, 0.5, p);
    }
    // chão que brilha (fogo, raio, luz, brasa): só o que está perto da tela, com teto de registros visitados por quadro
    let m = 0,
      vis = 0;
    const brilho = QUAL >= 2;
    for (const [key, s2] of J.solo) {
      if (++vis > 1500) break;
      if (s2.ate < J.t || (s2.t !== "fogo" && s2.t !== "eletrico" && s2.t !== "luz" && s2.t !== "queimado")) continue;
      const v = key.indexOf(","),
        x = +key.slice(0, v) * CEL + 4,
        y = +key.slice(v + 1) * CEL + 4;
      if (Math.abs(x - P.x) > VW / 2 + 30 || Math.abs(y - P.y) > VH / 2 + 30) continue;
      if (++m > 60) break;
      const qm = s2.t === "queimado",
        fogo = s2.t === "fogo",
        k = fogo ? tremor2(x, y, 0.15) : 1;
      novaLuz(
        x,
        y,
        (qm ? 12 : 22) * k,
        qm ? 0.35 : 0.7,
        brilho && m <= 24 ? (fogo ? "#ff8a3d" : qm ? "#ff6a20" : s2.t === "eletrico" ? "#fff3a0" : "#fff3c4") : "",
        (qm ? 9 : 14) * k,
        qm ? 0.12 : 0.18,
        qm ? 0 : 0.35,
        qm ? 0.4 : 0.8
      );
    }
    let b = 0;
    for (const a of J.cena.ar) {
      if (a.k !== "brasas" && a.k !== "vagalumes") continue;
      if (++b > 20) break;
      novaLuz(a.x, a.y - a.z, 0, 0, a.k === "brasas" ? "#ff9a50" : "#d8ff8a", 5, 0.25, 0, 1);
    }
  }
  // chefe e mini: aura na cor do elemento, respirando devagar
  for (const e of J.inimigos)
    if ((e.chefe || e.mini) && e.hp > 0) {
      const pul = 1 + 0.25 * Math.sin((J.t || 0) * 2.6 + e.x * 0.01);
      novaLuz(e.x, e.y, 46, 0.55, COR[e.el] || "#ffffff", 30 * (0.9 + 0.1 * pul), 0.18 * pul, 0, 0, e);
    }
  luzesVivas(novaLuz); // relâmpago no chão, relâmpago ao longe, brasas do chão queimado (08l_cenario_vivo)
  // entradas paradas além do fim não seguram personagens mortos na memória
  for (let i = nLuzes; i < LUZES.length && LUZES[i].quem; i++) LUZES[i].quem = null;
  return LUZES;
}
// ---------------------------------------------------------------- luz dominante e direção do sol/lua
/** direção da sombra pelo céu do reino: sol de dia (de cima à esquerda, um pouco diferente em cada reino), lua à noite
 *  (do outro lado, mais curta); no crepúsculo o sol desce e a sombra fica mais comprida e mais deitada.
 *  Devolve o deslocamento da sombra por unidade de altura (sx, sy), já achatado no chão. */
const SOL = { sx: 0.55, sy: 0.36, u: "", c: -1 };
export function dirSol() {
  const u = R && R.universo ? R.universo : "",
    c = Math.round(crepusculo() * 20) / 20;
  if (SOL.u === u && SOL.c === c) return SOL;
  const L = (UNIV[u] || {}).luz || {};
  let h = 0;
  for (let i = 0; i < u.length; i++) h = (h * 31 + u.charCodeAt(i)) | 0;
  const giro = (((h >>> 0) % 1000) / 1000 - 0.5) * 0.7, // ±20°
    a = (L.noite ? Math.PI - 0.6 : 0.58) + giro,
    comp = (L.noite ? 0.5 : 0.66) * (1 + 0.85 * c);
  SOL.sx = Math.cos(a) * comp;
  SOL.sy = Math.sin(a) * comp * (1 - 0.35 * c);
  SOL.u = u;
  SOL.c = c;
  return SOL;
}
const DOM = { dx: 0, dy: 0, f: 0, cor: "", d: 0, r: 1 };
/** a luz que mais ilumina um ponto (sem contar a luz do próprio dono): direção da luz até o ponto, força 0..1 e cor */
export function luzDominante(x: number, y: number, quem?: unknown) {
  const Ls = luzesDoQuadro();
  let sx = 0,
    sy = 0,
    melhor = 0;
  DOM.cor = "";
  DOM.d = 0;
  DOM.r = 1;
  for (let i = 0; i < nLuzes; i++) {
    const l = Ls[i];
    if (l.dom <= 0 || (quem && l.quem === quem)) continue;
    const dx = x - l.x,
      dy = y - l.y,
      alc = l.r * 1.3,
      d2 = dx * dx + dy * dy;
    if (d2 > alc * alc || d2 < 4) continue;
    const d = Math.sqrt(d2),
      q = 1 - d / alc,
      w = l.dom * l.forca * q * q;
    sx += (dx / d) * w;
    sy += (dy / d) * w;
    if (w > melhor) {
      melhor = w;
      DOM.cor = l.cor || "#ffe0b0";
      DOM.d = d;
      DOM.r = alc;
    }
  }
  const m = Math.hypot(sx, sy);
  DOM.dx = m > 1e-6 ? sx / m : 0;
  DOM.dy = m > 1e-6 ? sy / m : 0;
  DOM.f = Math.min(1, m); // luzes de lados opostos se anulam (a soma dos pesos exagerava a força)
  return DOM;
}
// direção suavizada por personagem (a sombra gira macia quando a luz muda, sem tremer com o vaivém da equipe)
const DIR_SOMB = new WeakMap<object, { sx: number; sy: number; t: number }>();
/** deslocamento da sombra de um personagem (herói, equipe, chefe): o sol/lua misturado com a luz dominante por perto */
export function dirSombra(quem: { x?: number; y?: number } | null | undefined) {
  const sol = dirSol();
  if (!quem || quem.x == null || quem.y == null) return sol;
  const L = (UNIV[R.universo] || {}).luz || {},
    ld = luzDominante(quem.x, quem.y, quem),
    w = Math.min(0.85, ld.f * (L.noite ? 1.4 : 0.8)),
    comp = 0.42 + 0.5 * Math.min(1, ld.d / ld.r);
  const sx = sol.sx * (1 - w) + ld.dx * comp * w,
    sy = sol.sy * (1 - w) + ld.dy * comp * 0.7 * w;
  let o = DIR_SOMB.get(quem as object);
  if (!o) {
    o = { sx, sy, t: J.t };
    DIR_SOMB.set(quem as object, o);
  } else if (o.t !== J.t) {
    const k = Math.abs(J.t - o.t) > 0.5 ? 1 : 0.15;
    o.sx += (sx - o.sx) * k;
    o.sy += (sy - o.sy) * k;
    o.t = J.t;
  }
  return o;
}
// ---------------------------------------------------------------- escuridão com poças de luz
export let LMAP: HTMLCanvasElement | null = null,
  FURO: HTMLCanvasElement | null = null;
export function desenharMapaLuz(ox: number, oy: number) {
  if (QUAL === 0 || SIM.ativo || J.escuro > 0.05) return;
  const A = nivelEscuro();
  if (A < 0.04) return;
  const k = 0.25,
    w = Math.ceil((VW + 2) * k),
    h = Math.ceil((VH + 2) * k);
  if (!LMAP) {
    LMAP = document.createElement("canvas");
    FURO = document.createElement("canvas");
    FURO.width = FURO.height = 64;
    const fg = FURO.getContext("2d")!,
      gr = fg.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.45, "rgba(255,255,255,.7)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    fg.fillStyle = gr;
    fg.fillRect(0, 0, 64, 64);
    pontilhar(FURO);
  }
  if (LMAP.width !== w || LMAP.height !== h) {
    LMAP.width = w;
    LMAP.height = h;
  }
  const g = LMAP.getContext("2d")!,
    L = (UNIV[R.universo] || {}).luz || {},
    c = crepusculo();
  g.globalCompositeOperation = "source-over";
  g.globalAlpha = 1;
  g.clearRect(0, 0, w, h);
  g.fillStyle = L.noite ? "rgba(8,6,22," + A + ")" : c > 0.3 ? "rgba(30,14,26," + A + ")" : "rgba(16,12,28," + A + ")";
  g.fillRect(0, 0, w, h);
  nuvensEm(g, ox - 1, oy - 1, k);
  J._nuvemFeita = true;
  // qualidade média (ou horda cheia): a variação larga do chão entra aqui, de graça (o mapa de luz é pequeno)
  if (QUAL === 1 || (QUAL >= 2 && hordaCheia())) variacaoNoMapaLuz(g, ox - 1, oy - 1, k, w, h);
  g.globalCompositeOperation = "destination-out";
  const furo = (x: number, y: number, r: number, a: number) => {
    const X = (x - ox + 1) * k,
      Y = (y - oy + 1) * k,
      R2 = r * k;
    if (R2 <= 0 || a <= 0.01 || X < -R2 || Y < -R2 || X > w + R2 || Y > h + R2) return;
    g.globalAlpha = Math.min(1, a);
    g.drawImage(FURO, X - R2, Y - R2, R2 * 2, R2 * 2);
  };
  const Ls = luzesDoQuadro();
  for (let i = 0; i < nLuzes; i++) furo(Ls[i].x, Ls[i].y, Ls[i].r, Ls[i].forca);
  emissivoNoMapaLuz(g, ox - 1, oy - 1, k, w, h); // lava e brasa do piso respiram na escuridão (08l_cenario_vivo)
  // à noite os inimigos são visíveis: cada um abre um pouco de luz em volta de si (só na escuridão, não é uma luz do mundo)
  if (L.noite) {
    let ne = 0;
    for (const e of J.inimigos) {
      if (e.hp <= 0 || e.oculto) continue;
      if (++ne > 70) break;
      furo(e.x, e.y - (e.tam || 10) * 0.4, e.chefe ? 50 : e.mini ? 30 : 16, e.chefe ? 0.8 : 0.5);
    }
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  const suave = lg.imageSmoothingEnabled;
  lg.imageSmoothingEnabled = true;
  lg.imageSmoothingQuality = "low";
  lg.drawImage(LMAP, -1, -1, w / k, h / k);
  lg.imageSmoothingEnabled = suave;
}
// ---------------------------------------------------------------- sombra projetada macia e orientada
// silhueta escura em ~1/4 da resolução da arte, com 2 pixels de folga: esticada com suavização ela vira uma sombra de borda
// macia (penumbra) sem filtro de desfoque. Custa menos que a silhueta cheia (imagem menor).
const SIL_SUAVE = new WeakMap<HTMLCanvasElement, { c: HTMLCanvasElement; w: number; h: number }>();
const FOLGA = 2;
/** a silhueta macia da sombra (também chamada no aquecimento da horda, fora do quadro) */
export function silhuetaSuave(spr: HTMLCanvasElement) {
  // a chave é a versão nítida: quando ela é refeita (tinta de contorno, qualidade que sobe) a sombra é refeita junto e a
  // velha sai do WeakMap com ela
  const src = baseHi(spr),
    ja = SIL_SUAVE.get(src);
  if (ja) return ja;
  // reduzida direto da arte e tingida aqui: a silhueta escura no tamanho cheio (um canvas a mais por quadro de arte, do
  // tamanho da versão nítida) só servia de passo intermediário. Dá o mesmo resultado: a redução filtra o alfa igual
  const h = Math.max(6, Math.round(spr.height * 1.25)),
    w = Math.max(4, Math.round((h * spr.width) / spr.height));
  const c = document.createElement("canvas");
  c.width = w + FOLGA * 2;
  c.height = h + FOLGA * 2;
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(src, FOLGA, FOLGA, w, h);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = "#05030a";
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = "source-over";
  c._suave = true;
  const o = { c, w, h }; // w, h: tamanho útil (sem a folga)
  SIL_SUAVE.set(src, o);
  return o;
}
/** desenha a silhueta macia no retângulo (dx, dy, w, h) do sprite, contando a folga */
function desenharSilSuave(spr: HTMLCanvasElement, dx: number, dy: number, w: number, h: number) {
  const o = silhuetaSuave(spr),
    fx = (FOLGA * w) / o.w,
    fy = (FOLGA * h) / o.h;
  lg.drawImage(o.c, dx - fx, dy - fy, w + fx * 2, h + fy * 2);
}
// quem tem luz própria na sombra: herói, equipe, chefe e mini (a horda comum segue o sol/lua, como o cenário)
type Quem = { x?: number; y?: number; chefe?: boolean; mini?: boolean } | null | undefined;
function comLuzPropria(q: Quem) {
  return q && !(q.chefe === false && !q.mini) ? q : null;
}
// sombra projetada no chão a partir dos pés: cenário e horda pela direção do sol/lua do reino; herói, equipe e chefe
// (passe `quem`) pela luz mais forte por perto, misturada com o céu
export function sombraProjetada(
  spr: HTMLCanvasElement,
  x: number,
  yPe: number,
  w: number,
  h: number,
  virar: boolean,
  forca: number,
  quem?: Quem,
  dir?: { sx: number; sy: number } // direção pronta (objetos do cenário com luz forte perto: 08l_cenario_vivo)
) {
  if (!spr || QUAL === 0 || SIM.ativo) return;
  const A = nivelEscuro(),
    a = (0.36 - A * 0.3) * (forca || 1);
  if (a < 0.03) return;
  const q = comLuzPropria(quem),
    d = dir || (q ? dirSombra(q) : dirSol()),
    a0 = lg.globalAlpha;
  lg.save();
  lg.globalAlpha = a0 * a;
  lg.translate(x, yPe);
  lg.transform(1, 0, -d.sx, -d.sy, 0, 0);
  if (virar) lg.scale(-1, 1);
  desenharSilSuave(spr, -w / 2, (-(spr._pe || spr.height) * h) / spr.height, w, h);
  lg.restore();
  lg.globalAlpha = a0;
}
/** para o passe de sombras em lote: a escuridão e a direção do sol do quadro, ou null sem sombra projetada (aparelho lento, simulação) */
export function sombraProjetadaPrep() {
  rimN = 0; // chamado uma vez por quadro, antes da fila de desenho: zera o teto de contornos de luz
  if (QUAL === 0 || SIM.ativo) return null;
  const s = dirSol();
  return { A: nivelEscuro(), sx: s.sx, sy: s.sy };
}
/** a mesma sombra projetada, sem salvar/restaurar o pincel: monta a transformação a partir da base T0 do quadro */
export function sombraProjetadaLote(
  T0: DOMMatrix,
  p: { A: number; sx?: number; sy?: number },
  spr: HTMLCanvasElement,
  x: number,
  yPe: number,
  w: number,
  h: number,
  virar: boolean,
  forca: number,
  a0: number,
  quem?: Quem
) {
  const a = (0.36 - p.A * 0.3) * (forca || 1);
  if (a < 0.03 || !spr) return;
  let sx = p.sx ?? 0.55,
    sy = p.sy ?? 0.36;
  const q = comLuzPropria(quem);
  if (q) {
    const d = dirSombra(q);
    sx = d.sx;
    sy = d.sy;
  }
  const s = virar ? -1 : 1;
  // T0 · translação(x, yPe) · inclinação [1 0 −sx −sy] · espelho(s)
  lg.setTransform(
    T0.a * s,
    T0.b * s,
    -sx * T0.a - sy * T0.c,
    -sx * T0.b - sy * T0.d,
    T0.a * x + T0.c * yPe + T0.e,
    T0.b * x + T0.d * yPe + T0.f
  );
  lg.globalAlpha = a0 * a;
  desenharSilSuave(spr, -w / 2, (-(spr._pe || spr.height) * h) / spr.height, w, h);
}
// ---------------------------------------------------------------- contorno de luz (rim light) sem mapa de normais
// A borda do corpo virada para a luz acende: silhueta menos a própria silhueta deslocada 2-3 pixels na direção da luz, somada
// ("lighter") na cor da luz. Só herói, equipe e chefe/mini (até 16 por quadro); máscaras prontas em cache limitado.
const RIM = new Map<string, HTMLCanvasElement>();
const RIM_MAX = 96;
let rimId = 0,
  rimN = 0;
const ID_RIM = new WeakMap<HTMLCanvasElement, number>();
function corCeu(noite: boolean, c: number) {
  const base = noite ? "#a8c0ff" : "#fff0d0";
  return c > 0.1 ? mistura(base, noite ? "#b090e0" : "#ffa860", Math.round(c * 4) / 6) : base;
}
// máscara da borda já tingida: uma por (quadro do sprite, rumo, deslocamento), com a cor guardada junto. A cor fica fora
// da chave (com ela o cache errava a cada projétil que passava); quando muda, a mesma máscara é refeita no lugar. Na
// tela cada contorno custa um drawImage só: tingir a cada quadro eram mais 3 operações por personagem (e, com GPU, um
// envio de textura novo por quadro), o que pesava na horda cheia.
// Tamanho: no máximo RIM_LADO pixels no lado maior. Na versão nítida inteira, cada máscara de chefe passava de 1 MB
// (96 delas estouravam a memória de canvas do Safari no iPhone); a borda é luz macia, esticada com suavização, e o herói
// e a equipe já cabem nesse tamanho (ficam iguais)
const COR_RIM = new WeakMap<HTMLCanvasElement, string>();
const RIM_LADO = 256;
/** escala da máscara sobre a versão nítida (1 ou menos) */
function escalaRim(b: HTMLCanvasElement) {
  return Math.min(1, RIM_LADO / Math.max(b.width, b.height));
}
function mascaraRim(spr: HTMLCanvasElement, ux: number, uy: number, desl: number, cor: string) {
  const base = baseHi(spr); // chave pela versão nítida: refeita (tinta, qualidade), ganha máscaras novas
  let id = ID_RIM.get(base);
  if (!id) ID_RIM.set(base, (id = ++rimId));
  const k = id + "|" + ux + "|" + uy + "|" + desl;
  let m = RIM.get(k);
  if (m) {
    RIM.delete(k); // o mais usado vai para o fim da fila
    RIM.set(k, m);
    if (COR_RIM.get(m) === cor) return m;
  } else if (RIM.size >= RIM_MAX) {
    // cache cheio: o canvas do mais antigo é reaproveitado (nada de criar canvas novo depois de aquecido)
    const k0 = RIM.keys().next().value!;
    m = RIM.get(k0)!;
    RIM.delete(k0);
  } else m = document.createElement("canvas");
  // recortada direto da versão nítida (só o alfa conta: a silhueta branca era um canvas a mais, do tamanho cheio, por quadro)
  const e = escalaRim(base),
    mw = Math.max(1, Math.round(base.width * e)),
    mh = Math.max(1, Math.round(base.height * e));
  if (m.width !== mw || m.height !== mh) {
    m.width = mw;
    m.height = mh;
  }
  const g = m.getContext("2d")!;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.globalCompositeOperation = "copy";
  g.drawImage(base, 0, 0, mw, mh);
  g.globalCompositeOperation = "destination-out";
  g.drawImage(base, -ux * desl, -uy * desl, mw, mh);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = cor;
  g.fillRect(0, 0, mw, mh);
  g.globalCompositeOperation = "source-over";
  COR_RIM.set(m, cor);
  RIM.set(k, m);
  return m;
}
// rumo da luz suavizado por personagem (não pula de lado a cada projétil que passa); a cor também: com luz fraca só troca
// quando a nova fica ~0,2 s (uma bala que cruza não pisca a borda, e a máscara não é refeita a cada vaivém, o que dava picos no quadro)
const RUMO_RIM = new WeakMap<object, { x: number; y: number; t: number; cor: string; corN: string; corT: number }>();
/** contorno de luz no corpo recém-desenhado (chame logo depois de desenhar o sprite, no mesmo lugar e com o mesmo pincel).
 *  quem: o personagem no mundo (x, y), para achar a luz que o ilumina */
export function rimLuz(
  spr: HTMLCanvasElement,
  dx: number,
  dy: number,
  w: number,
  h: number,
  quem: { x?: number; y?: number } | null | undefined
) {
  if (!spr || QUAL === 0 || SIM.ativo || !quem || quem.x == null || quem.y == null || !J) return;
  if (++rimN > 16) return;
  const L = (UNIV[R.universo] || {}).luz || {},
    ld = luzDominante(quem.x, quem.y, quem),
    sol = dirSol(),
    c = crepusculo();
  // direção até a luz (no mundo): a luz forte por perto, senão o céu (contrário da sombra)
  const fp = ld.f,
    ms = Math.hypot(sol.sx, sol.sy) || 1;
  let lx = -sol.sx / ms,
    ly = -sol.sy / ms,
    cor: string;
  if (fp > 0.08) {
    const w2 = Math.min(1, fp * 2.5);
    lx = lx * (1 - w2) - ld.dx * w2;
    ly = ly * (1 - w2) - ld.dy * w2;
  }
  {
    let o = RUMO_RIM.get(quem as object);
    if (!o) RUMO_RIM.set(quem as object, (o = { x: lx, y: ly, t: J.t, cor: "", corN: "", corT: 0 }));
    else if (o.t !== J.t) {
      const k = Math.abs(J.t - o.t) > 0.5 ? 1 : 0.12;
      o.x += (lx - o.x) * k;
      o.y += (ly - o.y) * k;
      o.t = J.t;
    }
    lx = o.x;
    ly = o.y;
    const alvo = fp > 0.25 ? ld.cor : corCeu(!!L.noite, c);
    // luz forte (clarão, explosão: até ~1,1) troca na hora; a espera é só para o vaivém fraco dos projéteis (até ~0,4)
    if (alvo === o.cor || !o.cor || fp > 0.6 || Math.abs(J.t - o.corT) > 0.5) {
      o.cor = o.corN = alvo;
      o.corT = J.t;
    } else if (alvo !== o.corN) {
      o.corN = alvo;
      o.corT = J.t;
    } else if (J.t - o.corT >= 0.2) o.cor = alvo;
    cor = o.cor;
  }
  const a = Math.min(0.8, (L.noite ? 0.4 : 0.26) + c * 0.12 + fp * 0.5) * (efeitosReduzidos() ? 0.6 : 1);
  if (a < 0.05) return;
  // a direção vai para o espaço do desenho (que pode estar espelhado, girado ou esticado) e é arredondada em 8 rumos
  const T = lg.getTransform(),
    det = T.a * T.d - T.b * T.c;
  if (Math.abs(det) < 1e-6) return;
  let vx = (T.d * lx - T.c * ly) / det,
    vy = (-T.b * lx + T.a * ly) / det;
  const mv = Math.hypot(vx, vy) || 1,
    ang = Math.round((Math.atan2(vy / mv, vx / mv) / Math.PI) * 4) / 4;
  vx = Math.round(Math.cos(ang * Math.PI) * 100) / 100;
  vy = Math.round(Math.sin(ang * Math.PI) * 100) / 100;
  // 2,5 pixels de tela interna, medidos na máscara (a silhueta é a versão nítida, maior que o sprite)
  const base = baseHi(spr),
    desl = Math.max(1, Math.round(((2.5 / Math.sqrt(Math.abs(det))) * base.width * escalaRim(base)) / w));
  const m = mascaraRim(spr, vx, vy, desl, cor),
    a0 = lg.globalAlpha,
    op = lg.globalCompositeOperation;
  lg.globalCompositeOperation = "lighter";
  lg.globalAlpha = a0 * a;
  const suave = lg.imageSmoothingEnabled;
  lg.imageSmoothingEnabled = true;
  lg.drawImage(m, 0, 0, m.width, m.height, dx, dy, w, h);
  lg.imageSmoothingEnabled = suave;
  lg.globalAlpha = a0;
  lg.globalCompositeOperation = op;
}
// ---------------------------------------------------------------- variação larga do chão (esconde a repetição do piso)
// O piso é uma peça de 220 px de mundo repetida; de longe a repetição aparece. Um ruído fractal periódico (256×256, assado uma
// vez) esticado a ~700 px de mundo, em luz suave por cima do piso, quebra a grade com manchas largas de claro e escuro.
let VAR_CHAO: HTMLCanvasElement | null = null,
  VAR_ALFA: HTMLCanvasElement | null = null,
  VAR_PAT: CanvasPattern | null = null,
  VAR_PAT_G: CanvasRenderingContext2D | null = null,
  VAR_LM: CanvasPattern | null = null,
  VAR_LM_G: CanvasRenderingContext2D | null = null;
const VAR_N = 256,
  VAR_MUNDO = 700;
// assada fora do quadro: o primeiro pedido agenda e devolve null (o chão fica sem a variação por um quadro)
let varAgendada = false;
function variacaoPronta() {
  if (VAR_CHAO) return VAR_CHAO;
  if (!varAgendada) {
    varAgendada = true;
    setTimeout(texturaVariacao, 0);
  }
  return null;
}
function texturaVariacao() {
  if (VAR_CHAO) return VAR_CHAO;
  const c = document.createElement("canvas"),
    ca = document.createElement("canvas");
  c.width = c.height = ca.width = ca.height = VAR_N;
  const g = c.getContext("2d")!,
    im = g.createImageData(VAR_N, VAR_N),
    d = im.data,
    ga = ca.getContext("2d")!,
    ima = ga.createImageData(VAR_N, VAR_N),
    da = ima.data;
  // ruído de valor periódico: a grade de cada oitava dá a volta (período = VAR_N), então a textura emenda sem costura
  const oit = [
    [4, 0.5],
    [8, 0.28],
    [16, 0.14],
    [32, 0.08]
  ];
  // a grade de sorteios de cada oitava é feita uma vez (antes eram 4 sorteios por pixel por oitava: ~170 ms no 1º uso)
  const grades = oit.map(([f], o) => {
    const t = new Float32Array(f * f);
    for (let y = 0; y < f; y++) for (let x = 0; x < f; x++) t[y * f + x] = hash2(x, y, 71 + o * 13);
    return t;
  });
  const per = (x: number, y: number, p: number, t: Float32Array) => {
    const xi = Math.floor(x),
      yi = Math.floor(y),
      fx = x - xi,
      fy = y - yi,
      u = fx * fx * (3 - 2 * fx),
      v = fy * fy * (3 - 2 * fy),
      x0 = xi % p,
      y0 = yi % p,
      x1 = (x0 + 1) % p,
      y1 = (y0 + 1) % p;
    const a = t[y0 * p + x0],
      b = t[y0 * p + x1],
      cc = t[y1 * p + x0],
      dd = t[y1 * p + x1];
    return a + (b - a) * u + (cc - a) * v + (a - b - cc + dd) * u * v;
  };
  let mn = 9,
    mx = -9;
  const val = new Float32Array(VAR_N * VAR_N);
  for (let y = 0; y < VAR_N; y++)
    for (let x = 0; x < VAR_N; x++) {
      let v = 0;
      for (let o = 0; o < oit.length; o++) {
        const f = oit[o][0];
        v += per((x / VAR_N) * f, (y / VAR_N) * f, f, grades[o]) * oit[o][1];
      }
      val[y * VAR_N + x] = v;
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
  for (let i = 0; i < val.length; i++) {
    const t = (val[i] - mn) / (mx - mn || 1),
      f = 0.06711056 * (i % VAR_N) + 0.00583715 * Math.floor(i / VAR_N),
      n = ((52.9829189 * (f - Math.floor(f))) % 1) - 0.5, // pontilhado de ±0,5: sem faixas
      cinza = Math.max(0, Math.min(255, Math.round(t * 255 + n)));
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = cinza;
    d[i * 4 + 3] = 255;
    da[i * 4 + 3] = cinza; // versão em alfa (para o mapa de luz): preto com transparência pelo ruído
  }
  g.putImageData(im, 0, 0);
  ga.putImageData(ima, 0, 0);
  // a versão da tela vai ampliada 2× com suavização e pontilhada: assim ela é desenhada sem suavização (vizinho mais próximo),
  // que custa menos da metade por quadro, sem degraus visíveis (cada texel fica com ~1,4 px de mundo)
  const c2 = document.createElement("canvas");
  c2.width = c2.height = VAR_N * 2;
  const g2 = c2.getContext("2d")!;
  g2.imageSmoothingEnabled = true;
  g2.imageSmoothingQuality = "high";
  // 3×3 cópias para a suavização da borda também dar a volta (a emenda some)
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) g2.drawImage(c, dx * c2.width, dy * c2.height, c2.width, c2.height);
  pontilhar(c2, 0.75);
  VAR_CHAO = c2;
  VAR_ALFA = ca;
  return c2;
}
/** logo depois do piso (qualidade alta): manchas largas em luz suave */
/** horda grande (mais de 110 na tela, o mesmo corte das sombras da horda): a variação do chão vai para o mapa de luz */
function hordaCheia() {
  return J.inimigos.length > 110;
}
export function variacaoChao(ox: number, oy: number) {
  if (QUAL < 2 || SIM.ativo || hordaCheia()) return;
  const tex = variacaoPronta();
  if (!tex) return;
  if (!VAR_PAT || VAR_PAT_G !== lg) {
    VAR_PAT = lg.createPattern(tex, "repeat");
    VAR_PAT_G = lg;
  }
  if (!VAR_PAT) return;
  const k = VAR_MUNDO / tex.width,
    px = ((ox % VAR_MUNDO) + VAR_MUNDO) % VAR_MUNDO,
    py = ((oy % VAR_MUNDO) + VAR_MUNDO) % VAR_MUNDO,
    suave = lg.imageSmoothingEnabled;
  lg.save();
  lg.imageSmoothingEnabled = false;
  lg.globalCompositeOperation = "soft-light";
  lg.globalAlpha = 0.16;
  lg.translate(-px, -py);
  lg.scale(k, k);
  lg.fillStyle = VAR_PAT;
  lg.fillRect(0, 0, (VW + VAR_MUNDO + 2) / k, (VH + VAR_MUNDO + 2) / k);
  lg.restore();
  lg.imageSmoothingEnabled = suave;
}
// qualidade média: a mesma variação entra no mapa de luz (pequeno) como escuro a mais e a menos — custo quase nenhum
function variacaoNoMapaLuz(g: CanvasRenderingContext2D, ox: number, oy: number, k: number, w: number, h: number) {
  if (!variacaoPronta()) return;
  const tex = VAR_ALFA!;
  if (!VAR_LM || VAR_LM_G !== g) {
    VAR_LM = g.createPattern(tex, "repeat");
    VAR_LM_G = g;
  }
  if (!VAR_LM) return;
  const e = (VAR_MUNDO / VAR_N) * k,
    P = VAR_MUNDO * k,
    px = (((ox * k) % P) + P) % P,
    py = (((oy * k) % P) + P) % P;
  // onde o ruído é alto a escuridão abre um pouco; onde é baixo fecha (a média fica igual)
  g.save();
  g.translate(-px, -py);
  g.scale(e, e);
  g.fillStyle = VAR_LM;
  g.globalCompositeOperation = "destination-out";
  g.globalAlpha = 0.24;
  g.fillRect(0, 0, (w + P + 2) / e, (h + P + 2) / e);
  g.globalCompositeOperation = "source-atop";
  g.globalAlpha = 0.1;
  g.fillStyle = "#000000";
  g.fillRect(0, 0, (w + P + 2) / e, (h + P + 2) / e);
  g.restore();
}
// ---------------------------------------------------------------- tom ambiente e brilho das luzes
// tom ambiente: multiplica a cena pela cor da luz do universo; perto do fim do mapa caminha para o crepúsculo
export function desenharLuzAmbiente(ox: number, oy: number) {
  const u = UNIV[R.universo];
  if (!u || !u.luz) return;
  const L = u.luz;
  const crep = crepusculo();
  const tom = crep > 0 ? mistura(L.tom, L.noite ? "#2a1a4a" : "#c06a50", crep * 0.6) : L.tom,
    forca = Math.min(0.55, L.forca + crep * (L.noite ? 0.06 : 0.16)) * (J.escuro > 0.05 ? 0.4 : 1) * pisoEscuroK();
  if (forca > 0.01) {
    lg.globalCompositeOperation = "multiply";
    lg.globalAlpha = forca / 0.62;
    lg.fillStyle = tom;
    lg.fillRect(-1, -1, VW + 2, VH + 2);
    lg.globalCompositeOperation = "source-over";
    lg.globalAlpha = 1;
  }
  // luzes: à noite brilham mais
  const k = 0.35 + (L.noite ? 0.65 : 0) + crep * 0.25;
  if (k < 0.3) return;
  lg.globalCompositeOperation = "lighter";
  const luz = (x: number, y: number, r: number, cor: string, a: number) => {
    const X = x - ox,
      Y = y - oy;
    if (r <= 0 || a <= 0.005 || X < -r || Y < -r || X > VW + r || Y > VH + r) return;
    lg.globalAlpha = Math.min(1, a * k);
    lg.drawImage(bolhaCor(J.cena, cor), X - r, Y - r, r * 2, r * 2);
  };
  const Ls = luzesDoQuadro();
  if (QUAL === 0) {
    // aparelho lento: só herói, equipe e clarões
    const P = J.jogador;
    if (L.noite) luz(P.x, P.y, 46, "#ffe0b0", 0.22);
    for (const s of ativos()) if (s.x != null) luz(s.x, s.y + 2, 20, COR[elementoDe(s)] || "#ffffff", 0.28);
    for (const f of J.flashes || []) {
      const q = f.t / f.max;
      luz(f.x, f.y, f.r * (0.5 + q * 0.5), f.cor, (1 - q) * 0.4);
    }
  } else
    for (let i = 0; i < nLuzes; i++) {
      const l = Ls[i];
      if (l.cor) luz(l.x, l.y, l.rc, l.cor, l.fc);
    }
  lg.globalCompositeOperation = "source-over";
  lg.globalAlpha = 1;
}
// ---------------------------------------------------------------- brilho (bloom) só do que brilha
// Antes o brilho reduzia a TELA INTEIRA e somava de volta borrada: o piso claro (mármore, neve, areia) "florescia" junto e tudo
// ficava lavado. Agora só as luzes do quadro (projéteis, clarões, tochas, fogo, auras) são desenhadas numa imagem de 1/4 da tela,
// somadas por cima em uma passada só, e só no retângulo onde há luz. Não lê a tela de volta.
export let BL1: HTMLCanvasElement | null = null;
const BLOOM_HORDA = 8,
  FORTES: (Luz | null)[] = [],
  FORTES_P: number[] = [];
export function bloomDasLuzes(ox: number, oy: number) {
  if (QUAL < 2 || SIM.ativo || !J.cena) return;
  const w1 = Math.max(8, Math.round(W / 4)),
    h1 = Math.max(8, Math.round(H / 4));
  if (!BL1) BL1 = document.createElement("canvas");
  if (BL1.width !== w1 || BL1.height !== h1) {
    BL1.width = w1;
    BL1.height = h1;
  }
  const g1 = BL1.getContext("2d")!,
    e = (S * w1) / W, // pixels da imagem pequena por pixel de mundo
    Ls = luzesDoQuadro(),
    red = efeitosReduzidos() ? 0.5 : 1,
    noite = 0.6 + 0.4 * Math.min(1, nivelEscuro() * 2.2);
  // retângulo sujo (o que foi desenhado): só ele é limpo e levado à tela
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1e9,
    y1 = -1e9;
  g1.globalCompositeOperation = "source-over";
  g1.globalAlpha = 1;
  g1.clearRect(0, 0, w1, h1);
  g1.globalCompositeOperation = "lighter";
  g1.imageSmoothingEnabled = true;
  const bola = (x: number, y: number, r: number, cor: string, a: number) => {
    const X = (x - ox) * e,
      Y = (y - oy) * e,
      R2 = r * e;
    if (R2 < 0.5 || a < 0.02 || X < -R2 || Y < -R2 || X > w1 + R2 || Y > h1 + R2) return;
    g1.globalAlpha = Math.min(1, a);
    g1.drawImage(bolhaCor(J.cena!, cor), X - R2, Y - R2, R2 * 2, R2 * 2);
    if (X - R2 < x0) x0 = X - R2;
    if (Y - R2 < y0) y0 = Y - R2;
    if (X + R2 > x1) x1 = X + R2;
    if (Y + R2 > y1) y1 = Y + R2;
  };
  if (hordaCheia()) {
    // horda cheia: só as BLOOM_HORDA luzes mais fortes, sem os miolos (cada bolha é uma operação de desenho; herói,
    // equipe e chefe não entram no bloom, então nada muda neles)
    let n = 0;
    for (let i = 0; i < nLuzes; i++) {
      const l = Ls[i];
      if (!l.cor || l.bl <= 0) continue;
      const p = l.rc * l.fc * l.bl;
      let j: number;
      if (n < BLOOM_HORDA) j = n++;
      else if (FORTES_P[BLOOM_HORDA - 1] >= p) continue;
      else j = BLOOM_HORDA - 1;
      while (j > 0 && FORTES_P[j - 1] < p) {
        FORTES[j] = FORTES[j - 1];
        FORTES_P[j] = FORTES_P[j - 1];
        j--;
      }
      FORTES[j] = l;
      FORTES_P[j] = p;
    }
    for (let i = 0; i < n; i++) {
      const l = FORTES[i]!;
      bola(l.x, l.y, l.rc * 1.2, l.cor, l.fc * l.bl);
      FORTES[i] = null;
    }
  } else
    for (let i = 0; i < nLuzes; i++) {
      const l = Ls[i];
      if (l.cor && l.bl > 0) bola(l.x, l.y, l.rc * 1.2, l.cor, l.fc * l.bl);
    }
  // miolo branco dos projéteis e clarões: o centro quente que faz a cor brilhar
  const semMiolo = hordaCheia();
  let np = 0;
  if (!semMiolo)
    for (const p of J.proj) {
      if (++np > 40) break;
      const v = VFX_EL[p.el] || VFX_EL.luz;
      bola(p.x, p.y, p.alvo || p.explode ? 7 : 5, mistura(v.c1, "#ffffff", 0.5), 0.2);
    }
  if (!semMiolo)
    for (const f of J.flashes || []) {
      const q = f.t / f.max;
      bola(f.x, f.y, f.r * 0.5, mistura(f.cor, "#ffffff", 0.5), (1 - q) * 0.2);
    }
  if (x1 < x0) return;
  x0 = Math.max(0, Math.floor(x0));
  y0 = Math.max(0, Math.floor(y0));
  x1 = Math.min(w1, Math.ceil(x1));
  y1 = Math.min(h1, Math.ceil(y1));
  if (x1 - x0 < 1 || y1 - y0 < 1) return;
  const kx = W / w1,
    ky = H / h1;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "low";
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.6 * noite * red;
  ctx.drawImage(BL1, x0, y0, x1 - x0, y1 - y0, x0 * kx, y0 * ky, (x1 - x0) * kx, (y1 - y0) * ky);
  ctx.restore();
}

// quanto a camada de arte em alta resolução deve escurecer (mesma conta da luz ambiente)
export function escurecimentoArte() {
  const u = UNIV[R.universo];
  if (!u || !u.luz || !J) return null;
  const L = u.luz;
  const crep = J.chefeVivo ? 1 : Math.max(0, Math.min(1, (J.t - MAPA_SEG * 0.6) / (MAPA_SEG * 0.4)));
  let forca = Math.min(0.55, L.forca + crep * (L.noite ? 0.06 : 0.16)) * (J.escuro > 0.05 ? 0.4 : 1);
  if (typeof passiva === "function" && passiva("imune_escuro")) forca *= 0.4;
  return { cor: tom(crep > 0 ? mistura(L.tom, L.noite ? "#2a1a4a" : "#c06a50", crep * 0.6) : L.tom, 0.35), a: forca * 0.75 };
}
