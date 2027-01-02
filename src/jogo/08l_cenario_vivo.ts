// Elementar · cenário vivo: relevo do chão, pé dos objetos, elemento onde tem elemento e marcas que os golpes deixam no chão
// Tudo aqui é só desenho: nada muda a simulação (nenhum sorteio de Math.random, nenhum estado do mapa é escrito) e nada roda
// com SIM.ativo. QUAL 0 desliga tudo; QUAL 1 usa a versão leve; "Efeitos reduzidos" tira tremulação e relâmpago ao longe.
//
//   1) relevo: um mapa de normais tirado do próprio piso (altura pela luminância), aceso pela direção do sol/lua das sombras e
//      assado UMA vez por piso, fora do quadro; o piso com relevo substitui o piso no padrão repetido (custo zero por quadro)
//   2) pé dos objetos: oclusão (AO) apertada onde o objeto toca o chão, por baixo da sombra de contato e da sombra orientada
//   3) elemento: chama viva nas tochas e braseiros (a própria chama da arte tremula), brasas raras, brilho frio que cintila no
//      gelo e na neve, brilho e reflexo das luzes na água, relâmpago que acende o chão por um instante
//   4) interações: fogo perto de gelo solta vapor e gotas e o gelo "derrete" (encolhe, fica molhado e volta devagar); raio deixa
//      marca chamuscada, fogo deixa chão queimado com brasas, gelo deixa geada que derrete. Decalques com teto, num canvas só
import "./08k_ira.js"; // ordem de carga: o módulo anterior primeiro (docs/ARQUITETURA.md)
import { baseHi, J, lg, R, SIM, UNIV, VH, VW } from "./01_nucleo.js";
import { efeitosReduzidos } from "./02_combate.js";
import { CEL, frio, hash2, pontilhar, soloNatural } from "./04_ambiente.js";
import { QUAL } from "./06_loop.js";
import { bolhaCor } from "./07_cenario.js";
import { dirSol, luzDominante, luzesDoQuadro, nLuzes } from "./08g_luz.js";
import { chao } from "./10_desenho.js";

// ================================================================ relógio visual (segue o relógio do mapa: pausa para junto)
let carimbosProntos = false;
function assarCarimbos() {
  texturaAO();
  for (let k = 0; k < 5; k++) for (let v = 0; v < (k === POCA ? 9 : 3); v++) carimbo(k, v);
  for (let v = 0; v < 3; v++) carimboLuz(v);
}
let vivoJ: unknown = null,
  vivoT = 0,
  vivoDt = 0,
  vivoQuadro = -1;
/** desliga o módulo inteiro (medida de custo e comparação antes/depois no modo de teste) */
export let vivoDesligado = false;
export function defVivoDesligado(v: boolean) {
  vivoDesligado = v;
}
function ligado() {
  return !SIM.ativo && !vivoDesligado && QUAL > 0 && !!J && !!J.cena;
}
/** o cenário vivo está valendo neste quadro (07b usa para a sombra firme dos objetos) */
export function cenarioVivoLigado() {
  return ligado();
}
/** avança o estado visual uma vez por quadro (chamado por qualquer passe de desenho deste módulo) */
function passoVivo() {
  if (!carimbosProntos) {
    // carimbos das marcas e textura do pé: assados de uma vez, fora do quadro (nada de canvas novo no meio da luta)
    carimbosProntos = true;
    setTimeout(assarCarimbos, 0);
  }
  if (vivoJ !== J) {
    vivoJ = J;
    vivoT = J.t;
    limparVivo();
  }
  if (vivoQuadro === J.t) return;
  vivoQuadro = J.t;
  vivoDt = Math.max(0, Math.min(0.1, J.t - vivoT));
  vivoT = J.t;
  if (vivoDt > 0) atualizarVivo(vivoDt);
}
function limparVivo() {
  nDec = 0;
  decSujo = true;
  nPart = 0;
  DERRETE.length = 0;
  raiosVistos = new WeakSet();
  luzRaio.t = -9;
  tRelampLonge = 6;
  pulsoLonge = -9;
}

// ================================================================ 1) relevo do chão
// Altura = luminância do piso (pedra clara em cima, rejunte escuro embaixo), suavizada; normal pelo gradiente; luz pela direção
// do sol/lua (a mesma das sombras). A cavidade (altura menos a média larga) escurece o rejunte: oclusão de ambiente barata.
// O piso aceso fica guardado por piso e por qualidade (teto de 2 pisos). Enquanto não fica pronto, o piso original serve.
// o piso do mapa (10_desenho guarda sem tipo)
type Piso = { cv?: HTMLCanvasElement; pat?: CanvasPattern | null; suave?: boolean; tam?: number };
function piso() {
  return chao as unknown as Piso | null;
}
const RELEVO = new Map<HTMLCanvasElement, (HTMLCanvasElement | null)[]>();
const RELEVO_MAX = 2;
let relevoFila: { cv: HTMLCanvasElement; q: number } | null = null;
/** o piso que o padrão repetido deve usar: com relevo (pronto) ou o original */
export function pisoRelevo(cv: HTMLCanvasElement): HTMLCanvasElement {
  if (!cv || SIM.ativo || vivoDesligado || QUAL === 0 || !cv.width || cv.width > 2048) return cv;
  const q = QUAL >= 2 ? 2 : 1;
  let e = RELEVO.get(cv);
  if (!e) {
    e = [null, null, null];
    RELEVO.set(cv, e);
    while (RELEVO.size > RELEVO_MAX) {
      const velho = RELEVO.keys().next().value;
      if (velho === undefined || velho === cv) break;
      RELEVO.delete(velho);
    }
  }
  // assado uma vez por piso, na qualidade da entrada no mapa: a troca automática de QUAL no meio da luta
  // reusa o que já existe (refazer um piso de 1024² trava 100 a 300 ms no celular)
  const pronto = e[2] || e[1];
  if (pronto) return pronto;
  if (!relevoFila) {
    relevoFila = { cv, q };
    setTimeout(assarRelevo, 30);
  }
  return cv;
}
// caixa (média) separável que dá a volta na borda (o piso é repetido: a emenda continua sem costura)
function caixa(src: Float32Array, dst: Float32Array, tmp: Float32Array, w: number, h: number, r: number) {
  const n = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    const o = y * w;
    let s = 0;
    for (let k = -r; k <= r; k++) s += src[o + ((k + w) % w)];
    for (let x = 0; x < w; x++) {
      tmp[o + x] = s / n;
      s += src[o + ((x + r + 1) % w)] - src[o + ((x - r + w) % w)];
    }
  }
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let k = -r; k <= r; k++) s += tmp[((k + h) % h) * w + x];
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = s / n;
      s += tmp[((y + r + 1) % h) * w + x] - tmp[((y - r + h) % h) * w + x];
    }
  }
}
function percentil(a: Float32Array, f: number) {
  const amostra: number[] = [];
  for (let i = 0; i < a.length; i += 13) amostra.push(Math.abs(a[i]));
  amostra.sort((x, y) => x - y);
  return amostra[Math.floor(amostra.length * f)] || 1e-3;
}
function assarRelevo() {
  const job = relevoFila;
  relevoFila = null;
  if (!job) return;
  const e = RELEVO.get(job.cv);
  if (!e || e[job.q]) return;
  const w = job.cv.width,
    h = job.cv.height,
    N = w * h;
  let im: ImageData;
  try {
    im = job.cv.getContext("2d")!.getImageData(0, 0, w, h);
  } catch {
    e[job.q] = job.cv; // piso sem leitura: fica o original
    return;
  }
  const d = im.data,
    L = new Float32Array(N),
    hs = new Float32Array(N),
    hb = new Float32Array(N),
    t = new Float32Array(N);
  for (let i = 0, j = 0; i < N; i++, j += 4) L[i] = (d[j] * 0.299 + d[j + 1] * 0.587 + d[j + 2] * 0.114) / 255;
  // escala do piso: 512 px cobrem ~220 px de mundo; o relevo é medido em pixels de mundo (o mesmo em piso de 1024)
  const k = Math.max(1, Math.round(w / 512));
  caixa(L, t, hb, w, h, k); // altura fina (duas passadas: quase gaussiana)
  caixa(t, hs, hb, w, h, k);
  caixa(hs, hb, t, w, h, 7 * k); // média larga (para a cavidade)
  // direção da luz no chão: contrária ao deslocamento da sombra (a sombra cai para longe da luz)
  const sol = dirSol(),
    m = Math.hypot(sol.sx, sol.sy) || 1,
    ux = sol.sx / m,
    uy = sol.sy / m,
    noite = !!((UNIV[R.universo] || {}).luz || {}).noite;
  const sh = new Float32Array(N),
    cav = t;
  for (let y = 0; y < h; y++) {
    const ym = ((y - k + h) % h) * w,
      yp = ((y + k) % h) * w,
      o = y * w;
    for (let x = 0; x < w; x++) {
      const gx = hs[o + ((x + k) % w)] - hs[o + ((x - k + w) % w)],
        gy = hs[yp + x] - hs[ym + x];
      sh[o + x] = -(gx * ux + gy * uy); // face virada para a luz: positivo
      cav[o + x] = hs[o + x] - hb[o + x];
    }
  }
  const esc = percentil(sh, 0.95),
    escC = percentil(cav, 0.95),
    forte = job.q >= 2,
    A = (forte ? 0.28 : 0.16) * (noite ? 0.85 : 1),
    B = forte ? 0.24 : 0.12;
  // luz quente de dia, fria à noite, nas faces acesas (bem pouco: o relevo não pode mudar a cor do piso)
  const tr = noite ? 0.96 : 1.04,
    tb = noite ? 1.05 : 0.95;
  for (let i = 0, j = 0; i < N; i++, j += 4) {
    const s = Math.max(-1.4, Math.min(1.4, sh[i] / esc)) * A,
      c0 = Math.max(-1.6, Math.min(1, cav[i] / escC)),
      c = c0 < 0 ? c0 * B : c0 * B * 0.25,
      f = 1 + s + c;
    if (s > 0) {
      const f2 = f * (1 + s * 0.6);
      d[j] = d[j] * (f + (tr - 1) * s * 4);
      d[j + 1] = d[j + 1] * (f + (f2 - f) * 0.3);
      d[j + 2] = d[j + 2] * (f + (tb - 1) * s * 4);
    } else {
      d[j] *= f;
      d[j + 1] *= f;
      d[j + 2] *= f;
    }
  }
  const c2 = document.createElement("canvas");
  c2.width = w;
  c2.height = h;
  c2.getContext("2d")!.putImageData(im, 0, 0);
  e[job.q] = c2;
  const pc = piso();
  if (pc && pc.cv === job.cv) pc.pat = null; // o padrão do piso é refeito com o relevo no próximo quadro
}

// ---------------------------------------------------------------- piso que brilha (lava, brasa): abre a escuridão e pulsa devagar
// Os pixels quentes do piso (laranja claro) viram uma máscara pequena, borrada, assada uma vez. No mapa de luz (1/4 da tela) ela
// fura a escuridão e pinta um pouco de laranja: a lava respira sem custo (o mapa de luz é pequeno e já é desenhado).
const EMISSIVO = new Map<HTMLCanvasElement, HTMLCanvasElement | null>();
const QUENTE = new WeakMap<HTMLCanvasElement, Uint8Array>(); // onde o piso é quente (para as brasas que sobem da lava)
let emFila: HTMLCanvasElement | null = null,
  emPat: CanvasPattern | null = null,
  emPatG: CanvasRenderingContext2D | null = null,
  emPatC: HTMLCanvasElement | null = null;
function emissivoDe(cv: HTMLCanvasElement) {
  if (EMISSIVO.has(cv)) return EMISSIVO.get(cv) || null;
  if (!emFila) {
    emFila = cv;
    setTimeout(assarEmissivo, 60);
  }
  return null;
}
function assarEmissivo() {
  const cv = emFila;
  emFila = null;
  if (!cv || EMISSIVO.has(cv)) return;
  let out: HTMLCanvasElement | null = null;
  try {
    const m = Math.max(32, Math.round(cv.width / 4)),
      c = document.createElement("canvas");
    c.width = c.height = m;
    const g = c.getContext("2d")!;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(cv, 0, 0, m, m);
    const im = g.getImageData(0, 0, m, m),
      d = im.data,
      quente = new Uint8Array(m * m);
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i],
        gg = d[i + 1],
        b = d[i + 2],
        q = r > 150 && r - b > 90 && gg > 50 ? Math.min(1, (r - 150) / 70) * Math.min(1, (r - b - 90) / 60) : 0;
      if (q > 0.1) n++;
      d[i] = 255;
      d[i + 1] = 150;
      d[i + 2] = 70;
      d[i + 3] = Math.round(q * 255);
      quente[i >> 2] = q > 0.5 ? 1 : 0;
    }
    if (n > m * m * 0.006) {
      g.putImageData(im, 0, 0);
      // borra um pouco (metade do tamanho e de volta, suave): vira halo
      const t = document.createElement("canvas");
      t.width = t.height = m >> 1;
      const gt = t.getContext("2d")!;
      gt.imageSmoothingEnabled = true;
      gt.drawImage(c, 0, 0, m >> 1, m >> 1);
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.6;
      g.drawImage(t, 0, 0, m, m);
      out = c;
      QUENTE.set(c, quente);
    }
  } catch {
    out = null;
  }
  EMISSIVO.set(cv, out);
  while (EMISSIVO.size > 2) {
    const velho = EMISSIVO.keys().next().value;
    if (velho === undefined || velho === cv) break;
    EMISSIVO.delete(velho);
  }
}
/** no mapa de luz (08g_luz), depois das poças de luz: o piso quente fura a escuridão e tinge de laranja, respirando */
export function emissivoNoMapaLuz(g: CanvasRenderingContext2D, bx: number, by: number, k: number, w: number, h: number) {
  const pc = piso();
  if (!ligado() || !pc || !pc.cv || !pc.suave) return;
  const m = emissivoDe(pc.cv);
  if (!m) return;
  if (!emPat || emPatG !== g || emPatC !== m) {
    emPat = g.createPattern(m, "repeat");
    emPatG = g;
    emPatC = m;
  }
  if (!emPat) return;
  const TC = pc.tam || pc.cv.width,
    e = (TC * k) / m.width,
    px = (((bx % TC) + TC) % TC) * k,
    py = (((by % TC) + TC) % TC) * k,
    resp = efeitosReduzidos() ? 0.6 : 0.6 + 0.22 * Math.sin(J.t * 1.6) + 0.08 * Math.sin(J.t * 3.7 + 1);
  g.save();
  g.translate(-px, -py);
  g.scale(e, e);
  g.fillStyle = emPat;
  g.globalCompositeOperation = "destination-out";
  g.globalAlpha = Math.min(1, resp);
  g.fillRect(0, 0, (w + TC * k + 2) / e, (h + TC * k + 2) / e);
  g.globalCompositeOperation = "source-over";
  g.globalAlpha = resp * 0.5;
  g.fillRect(0, 0, (w + TC * k + 2) / e, (h + TC * k + 2) / e);
  g.restore();
}

// ================================================================ 2) pé dos objetos: oclusão onde o objeto toca o chão
let AO: HTMLCanvasElement | null = null;
function texturaAO() {
  if (AO) return AO;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 32;
  const g = c.getContext("2d")!,
    gr = g.createRadialGradient(32, 16, 0, 32, 16, 32);
  gr.addColorStop(0, "rgba(6,4,10,.95)");
  gr.addColorStop(0.35, "rgba(6,4,10,.7)");
  gr.addColorStop(0.7, "rgba(6,4,10,.22)");
  gr.addColorStop(1, "rgba(6,4,10,0)");
  g.setTransform(1, 0, 0, 0.5, 0, 8);
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  pontilhar(c, 2);
  c._suave = true;
  AO = c;
  return c;
}
/** oclusão no pé (antes do desenho do objeto): elipse apertada e escura, menor que a sombra de contato */
export function aoPe(xc: number, yPe: number, w: number, forca: number) {
  if (!ligado()) return;
  const larg = Math.max(6, w * 0.78),
    alt = Math.max(2.2, larg * 0.2),
    a0 = lg.globalAlpha;
  lg.globalAlpha = a0 * (QUAL >= 2 ? 0.62 : 0.45) * forca;
  lg.drawImage(texturaAO(), xc - larg / 2, yPe - alt * 0.62, larg, alt);
  lg.globalAlpha = a0;
}
// ---------------------------------------------------------------- sombra longa dos objetos perto de luz forte
// A sombra firme do cenário vivo segue o sol/lua. Com luz forte perto do pé (clarão de explosão, fogo, tocha), ela gira para
// longe da luz, encurta e clareia, como a sombra dos personagens (dirSombra): antes a sombra escura atravessava o halo do
// clarão e ainda apontava para o lado da luz. Só conta com a lista de luzes do quadro (nada de ler pixels); teto de objetos
// consultados por quadro, e quem passa do teto fica com o último valor guardado. Luz fraca (equipe, projétil de passagem)
// não mexe na sombra.
type SombObj = { sx: number; sy: number; h: number; f: number; t: number };
const SOMB_OBJ = new WeakMap<PropCena, SombObj>();
const SOMB_TETO = 48,
  SOMB_TETO_HORDA = 20;
let sombQuadro = -1,
  sombN = 0;
/** há alguma luz forte (dom × força ≥ 0,22, a mesma régua do limiar abaixo) ao alcance deste pé? */
function luzForteAlcance(x: number, y: number, p: PropCena) {
  const Ls = luzesDoQuadro();
  for (let i = 0; i < nLuzes; i++) {
    const l = Ls[i];
    if (l.dom * l.forca < 0.22 || l.quem === p) continue;
    const dx = x - l.x,
      dy = y - l.y,
      alc = l.r * 1.3;
    if (dx * dx + dy * dy < alc * alc) return true;
  }
  return false;
}
function voltarAoSol(o: SombObj, sol: { sx: number; sy: number }) {
  const k = J.t - o.t > 0.5 ? 1 : efeitosReduzidos() ? 0.1 : 0.12;
  o.sx += (sol.sx - o.sx) * k;
  o.sy += (sol.sy - o.sy) * k;
  o.h += (1 - o.h) * k;
  o.f += (1 - o.f) * k;
  o.t = J.t;
}
/** direção, altura (×) e força (×) da sombra longa de um objeto com o pé em (x, yPe) no mundo; null = só o sol/lua */
export function sombraObjeto(p: PropCena, x: number, yPe: number): SombObj | null {
  if (!ligado()) return null;
  if (sombQuadro !== J.t) {
    sombQuadro = J.t;
    sombN = 0;
  }
  const sol = dirSol();
  let o = SOMB_OBJ.get(p);
  // sem luz forte ao alcance: nem entra no teto (o teto valia pela ordem de desenho e deixava de fora quem vinha depois)
  const forte = luzForteAlcance(x, yPe, p);
  if (!forte) {
    if (!o) return null;
    if (o.t !== J.t) voltarAoSol(o, sol);
    return o.f > 0.995 && Math.abs(o.sx - sol.sx) + Math.abs(o.sy - sol.sy) < 0.01 ? null : o;
  }
  if (sombN >= (J.inimigos.length > 110 ? SOMB_TETO_HORDA : SOMB_TETO)) return o && o.t > J.t - 0.5 ? o : null;
  sombN++;
  const L = (UNIV[R.universo] || {}).luz || {},
    ld = luzDominante(x, yPe, p),
    // só luz forte conta: a equipe (força até ~0,2) e um projétil passando não balançam as pedras
    w = Math.max(0, Math.min(1, (ld.f - 0.22) / 0.5)) * (L.noite ? 1 : 0.92),
    perto = 1 - Math.min(1, ld.d / ld.r),
    comp = 0.34 + 0.4 * (1 - perto);
  let sx = sol.sx,
    sy = sol.sy,
    h = 1,
    f = 1;
  if (w > 0) {
    sx = sol.sx * (1 - w) + ld.dx * comp * w;
    sy = sol.sy * (1 - w) + ld.dy * comp * 0.7 * w;
    h = 1 - 0.3 * w; // a sombra longa (×1,3) volta ao tamanho comum
    f = 1 - w * (0.35 + 0.35 * perto); // e clareia: no miolo da luz quase some
  }
  if (!o) {
    if (w <= 0) return null; // nunca teve luz forte perto: o sol/lua de sempre, sem guardar nada
    o = { sx, sy, h, f, t: J.t };
    SOMB_OBJ.set(p, o);
    return o;
  }
  if (o.t !== J.t) {
    // acende rápido e volta devagar para o sol (efeitos reduzidos: sempre devagar)
    const sobe = f < o.f,
      k = J.t - o.t > 0.5 ? 1 : efeitosReduzidos() ? 0.1 : sobe ? 0.35 : 0.12;
    o.sx += (sx - o.sx) * k;
    o.sy += (sy - o.sy) * k;
    o.h += (h - o.h) * k;
    o.f += (f - o.f) * k;
    o.t = J.t;
  }
  return o;
}

// ================================================================ 3) elemento onde tem elemento
// ---------------------------------------------------------------- chama viva: a chama da própria arte tremula por cima
type Chama = { c: HTMLCanvasElement; bx: number; by: number; bw: number; bh: number; cx: number; topo: number; base: number } | null;
const CHAMA = new WeakMap<HTMLCanvasElement, Chama>();
// pixels quentes e claros da arte (chama, brasa, papel aceso da lanterna) viram uma máscara; o resto fica transparente
function mascaraChama(spr: HTMLCanvasElement): Chama {
  if (CHAMA.has(spr)) return CHAMA.get(spr) || null;
  const b = baseHi(spr);
  let out: Chama = null;
  try {
    const w = b.width,
      h = b.height,
      c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d")!;
    g.drawImage(b, 0, 0);
    const im = g.getImageData(0, 0, w, h),
      d = im.data;
    let n = 0,
      sx = 0,
      x0 = w,
      y0 = h,
      x1 = -1,
      y1 = -1;
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i += 4) {
        const r = d[i],
          gg = d[i + 1],
          bb = d[i + 2],
          a = d[i + 3];
        // quente: vermelho alto, azul baixo, claro
        const q = a > 40 && r > 190 && gg > 90 && r - bb > 90 ? Math.min(1, ((r + gg) / 2 - 140) / 90) : 0;
        if (q <= 0.05) {
          d[i + 3] = 0;
          continue;
        }
        d[i + 3] = Math.round(255 * q);
        n++;
        sx += x;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    if (n > w * h * 0.004 && y1 > y0) {
      g.putImageData(im, 0, 0);
      c._suave = true;
      out = { c, bx: x0 / w, by: y0 / h, bw: (x1 - x0 + 1) / w, bh: (y1 - y0 + 1) / h, cx: sx / n / w, topo: y0 / h, base: (y1 + 1) / h };
    }
  } catch {
    out = null;
  }
  CHAMA.set(spr, out);
  return out;
}
// onde fica a chama de cada tocha (para as brasas): guardado quando a tocha é desenhada
const POS_CHAMA = new WeakMap<PropCena, { x: number; y: number; t: number }>();
function tremula(x: number, fase: number) {
  const t = J.t,
    k = efeitosReduzidos() ? 0.3 : 1;
  return k * (0.55 * Math.sin(t * 9.3 + fase) + 0.3 * Math.sin(t * 17.1 + x * 0.7) + 0.15 * Math.sin(t * 31 + fase * 2));
}
/** depois do desenho de um objeto do cenário: chama viva, brilho do gelo e gelo derretendo (x, y: canto do sprite na tela) */
export function propVivo(p: PropCena, spr: HTMLCanvasElement, x: number, y: number, w: number, h: number, ox: number, oy: number) {
  if (!ligado()) return;
  passoVivo();
  if (p.tipo === "luz" || p.queima > 0) {
    const ch = p.tipo === "luz" ? mascaraChama(spr) : null;
    if (ch) {
      const fase = (p.x * 0.37 + p.y * 0.11) % 6.28,
        f = tremula(p.x, fase),
        estica = 1 + 0.07 * f,
        vento = ((J.cena && J.cena.Wx) || 0) * 0.0025,
        by = y + ch.base * h,
        sx = ch.bx * spr.width,
        sy = ch.by * spr.height,
        sw = ch.bw * spr.width,
        sh = ch.bh * spr.height,
        dx = x + ch.bx * w,
        dw = ch.bw * w,
        dh = ch.bh * h * estica;
      // a máscara está na resolução da versão nítida: recorte em coordenadas dela
      const kx = ch.c.width / spr.width,
        ky = ch.c.height / spr.height;
      lg.save();
      lg.globalCompositeOperation = "lighter";
      lg.translate(dx + dw / 2, by);
      lg.transform(1, 0, vento + 0.02 * f, 1, 0, 0);
      lg.globalAlpha = (QUAL >= 2 ? 0.5 : 0.36) + 0.2 * f;
      lg.drawImage(ch.c, sx * kx, sy * ky, sw * kx, sh * ky, -dw / 2, -dh, dw, dh);
      // língua de cima: a mesma chama, mais estreita e mais alta, bem fraca (a ponta da chama "lambe" o ar)
      if (QUAL >= 2) {
        lg.globalAlpha = 0.2 + 0.14 * Math.max(0, f);
        lg.drawImage(ch.c, sx * kx, sy * ky, sw * kx, sh * ky * 0.6, -dw * 0.35, -dh * 1.22, dw * 0.7, dh * 0.75);
      }
      lg.restore();
      POS_CHAMA.set(p, { x: dx + dw / 2 + ox, y: y + ch.topo * h + oy + 1, t: J.t });
    } else if (p.tipo === "luz") POS_CHAMA.set(p, { x: x + w / 2 + ox, y: y + h * 0.15 + oy, t: J.t });
  }
  const gelo = p.tipo === "gelo" || p.congela > 0;
  if (gelo) {
    // brilho frio que cintila de vez em quando: uma estrela de luz num ponto da metade de cima
    const slot = Math.floor(J.t * 1.3 + hash2(Math.round(p.x), Math.round(p.y), 5) * 7),
      hh = hash2(slot, Math.round(p.x) * 7 + Math.round(p.y), 11);
    if (hh < (efeitosReduzidos() ? 0.2 : 0.5)) {
      const q = (J.t * 1.3 + hash2(Math.round(p.x), Math.round(p.y), 5) * 7) % 1,
        a = Math.sin(q * Math.PI);
      if (a > 0.05) {
        const px = Math.round(x + w * (0.25 + 0.5 * hash2(slot, 3, Math.round(p.x)))),
          py = Math.round(y + h * (0.15 + 0.35 * hash2(slot, 9, Math.round(p.y))));
        estrela(px, py, a, "#eef8ff");
      }
    }
    const dv = derreteDe(p);
    if (dv && dv.m > 0.02) {
      // molhado: o próprio bloco somado, pulsando de leve, e uma faixa de brilho escorrendo
      lg.save();
      lg.globalCompositeOperation = "lighter";
      lg.globalAlpha = Math.min(0.35, dv.m * 0.32) * (0.8 + 0.2 * Math.sin(J.t * 5 + p.x));
      lg.drawImage(spr, x, y, w, h); // o próprio gelo (versão nítida) somado: brilho molhado sem canvas por sprite
      lg.globalAlpha = Math.min(0.6, dv.m * 0.55);
      lg.fillStyle = "#f2fbff";
      const fx = Math.round(x + w * 0.3),
        fy = Math.round(y + h * 0.2 + ((J.t * 6) % Math.max(2, h * 0.5)));
      lg.fillRect(fx, fy, 1, 2);
      lg.restore();
    }
  }
}
/** fator de altura do gelo derretendo (o gelo baixa um pouco e volta devagar) */
export function alturaDerretendo(p: PropCena) {
  if (!ligado()) return 1;
  const dv = derreteDe(p);
  return dv ? 1 - 0.12 * Math.min(1, dv.m) : 1;
}
// estrela de brilho na grade do mundo: ponto claro e braços de 1 px quando o brilho está no auge
function estrela(px: number, py: number, a: number, cor: string) {
  const a0 = lg.globalAlpha,
    op = lg.globalCompositeOperation;
  lg.globalCompositeOperation = "lighter";
  lg.fillStyle = cor;
  lg.globalAlpha = Math.min(1, a);
  lg.fillRect(px, py, 1, 1);
  if (a > 0.55) {
    lg.globalAlpha = (a - 0.55) * 1.6;
    lg.fillRect(px - 1, py, 1, 1);
    lg.fillRect(px + 1, py, 1, 1);
    lg.fillRect(px, py - 1, 1, 1);
    lg.fillRect(px, py + 1, 1, 1);
    if (a > 0.85) {
      lg.globalAlpha = (a - 0.85) * 2;
      lg.fillRect(px - 2, py, 1, 1);
      lg.fillRect(px + 2, py, 1, 1);
      lg.fillRect(px, py - 2, 1, 1);
      lg.fillRect(px, py + 2, 1, 1);
    }
  }
  lg.globalAlpha = a0;
  lg.globalCompositeOperation = op;
}
// ---------------------------------------------------------------- gelo que derrete (estado só visual, por objeto)
const DERRETE: { p: PropCena; m: number }[] = [];
function derreteDe(p: PropCena) {
  for (const d of DERRETE) if (d.p === p) return d;
  return null;
}
function esquentarGelo(p: PropCena, q: number) {
  let d = derreteDe(p);
  if (!d) {
    if (DERRETE.length >= 12) DERRETE.shift();
    d = { p, m: 0 };
    DERRETE.push(d);
  }
  d.m = Math.min(1.2, d.m + q);
  for (let i = 0; i < 3; i++) novaPart(VAPOR, p.x + (i - 1) * 4, p.y - 2, 6 + i * 4);
  novoDec(POCA, p.x, p.y + 4, 0.9 + Math.min(0.4, d.m * 0.3)); // a água do gelo escorre e empoça no pé
}

// ---------------------------------------------------------------- partículas próprias (vapor, gotas, brasas): teto fixo
const VAPOR = 0,
  GOTA = 1,
  BRASA = 2,
  ONDA = 3;
type PartViva = { k: number; x: number; y: number; z: number; vx: number; vz: number; vida: number; max: number; f: number };
const PARTS: PartViva[] = [];
let nPart = 0,
  semPart = 0;
const PART_MAX = 90;
function novaPart(k: number, x: number, y: number, z: number) {
  if (nPart >= PART_MAX) return;
  let p = PARTS[nPart];
  if (!p) p = PARTS[nPart] = { k: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0, vida: 0, max: 0, f: 0 };
  nPart++;
  const h = hash2(++semPart, k, 29),
    h2 = hash2(semPart, k, 31);
  p.k = k;
  p.x = x;
  p.y = y;
  p.z = z;
  p.f = h * 6.28;
  if (k === VAPOR) {
    p.vx = (h - 0.5) * 6;
    p.vz = 10 + h2 * 8;
    p.max = p.vida = 0.9 + h2 * 0.7;
  } else if (k === GOTA) {
    p.vx = 0;
    p.vz = 0;
    p.max = p.vida = 2;
  } else if (k === BRASA) {
    p.vx = (h - 0.5) * 8;
    p.vz = 12 + h2 * 10;
    p.max = p.vida = 1 + h2 * 0.8;
  } else {
    p.vx = 0;
    p.vz = 0;
    p.max = p.vida = 0.45;
  }
}
function atualizarParts(dt: number) {
  for (let i = 0; i < nPart; i++) {
    const p = PARTS[i];
    p.vida -= dt;
    if (p.k === GOTA) {
      p.vz -= 160 * dt;
      p.z += p.vz * dt;
      if (p.z <= 0) {
        p.z = 0;
        p.k = ONDA;
        p.max = p.vida = 0.45;
      }
    } else if (p.k === VAPOR || p.k === BRASA) {
      const C = J.cena;
      p.x += (p.vx + (C ? C.Wx * 0.12 : 0) + Math.sin(J.t * 3 + p.f) * 3) * dt;
      p.z += p.vz * dt;
      p.vz *= 1 - 0.6 * dt;
    }
    if (p.vida <= 0) {
      // troca com o último (ordem não importa)
      nPart--;
      PARTS[i] = PARTS[nPart];
      PARTS[nPart] = p;
      i--;
    }
  }
}

// ---------------------------------------------------------------- relâmpago: acende o chão por um instante; relâmpago ao longe
let raiosVistos = new WeakSet<object>();
let nLava = 0,
  semLava = 0;
const luzRaio = { x: 0, y: 0, t: -9 };
let tRelampLonge = 6,
  pulsoLonge = -9,
  nLonge = 0;
// relâmpago ao longe: até três pulsos espaçados de 0,36 s (menos de 3 por segundo), só fora dos "Efeitos reduzidos"
function brilhoLonge() {
  const q = J.t - pulsoLonge;
  if (q < 0 || q > 0.9) return 0;
  const P = [
    [0, 0.09, 1],
    [0.36, 0.06, 0.55],
    [0.72, 0.12, 0.8]
  ];
  for (const [t0, d, a] of P) if (q >= t0 && q < t0 + d) return a * (1 - (q - t0) / d);
  return 0;
}
/** luzes deste módulo entram na lista única de luzes do quadro (08g_luz chama) */
export function luzesVivas(
  nova: (x: number, y: number, r: number, forca: number, cor: string, rc: number, fc: number, dom: number, bl?: number) => void
) {
  if (!ligado()) return;
  passoVivo();
  const qr = J.t - luzRaio.t;
  if (qr >= 0 && qr < 0.5) {
    // relâmpago que caiu: o chão em volta clareia e apaga em meio segundo (dois picos fora dos "Efeitos reduzidos", 0,25 s entre eles)
    const red = efeitosReduzidos(),
      a = red
        ? (1 - qr / 0.5) * 0.6
        : qr < 0.12
          ? 1 - qr / 0.12
          : qr < 0.25
            ? 0.25
            : qr < 0.37
              ? 0.7 * (1 - (qr - 0.25) / 0.12)
              : 0.1 * (1 - qr);
    if (a > 0.01) nova(luzRaio.x, luzRaio.y, 110, Math.min(0.9, a), "#d8e6ff", 60, 0.26 * a, 1.2 * a, 0.2 * a);
  }
  const lb = brilhoLonge();
  if (lb > 0.01) {
    const P = J.jogador;
    nova(P.x - 140, P.y - 110, 320, 0.5 * lb, "#c8d8ff", 260, 0.2 * lb, 0);
  }
  // brasas do chão queimado: luzinhas laranja (poucas)
  let nb = 0;
  for (let i = 0; i < nDec && nb < 8; i++) {
    const d = DEC[i];
    if (d.k !== QUEIMA) continue;
    const idade = J.t - d.t0;
    if (idade > 2.6 || idade < 0) continue;
    nb++;
    nova(d.x, d.y, 0, 0, "#ff7a30", 9, 0.22 * (1 - idade / 2.6), 0, 0.5);
  }
}

// ---------------------------------------------------------------- brilho na água e na neve (grade do mundo)
function brilhosChao(ox: number, oy: number) {
  const C = J.cena!;
  if (C.kit.submerso) return;
  const frioMapa = frio(),
    noite = !!((UNIV[R.universo] || {}).luz || {}).noite,
    red = efeitosReduzidos(),
    c0 = Math.floor(ox / CEL),
    c1 = Math.ceil((ox + VW) / CEL),
    r0 = Math.floor(oy / CEL),
    r1 = Math.ceil((oy + VH) / CEL),
    dens = QUAL >= 2 ? 0.08 : 0.04,
    vel = red ? 0.5 : 1;
  let n = 0;
  for (let cy = r0; cy <= r1; cy++)
    for (let cx = c0; cx <= c1; cx++) {
      const h = hash2(cx, cy, 101);
      if (h > dens) continue;
      const t = soloNatural(cx, cy),
        agua = t === "agua",
        gelo = t === "gelo" || (frioMapa && h < dens * 0.5);
      if (!agua && !gelo) continue;
      // cada ponto acende uma vez por ciclo, rápido (um brilho curto, não um pisca-pisca)
      const per = agua ? 1.6 + h * 30 : 2.4 + h * 40,
        q = (J.t * vel + hash2(cx, cy, 103) * per) % per,
        dur = agua ? 0.5 : 0.7;
      if (q > dur) continue;
      const a = Math.sin((q / dur) * Math.PI) * (agua ? 0.75 : 0.85);
      const px = cx * CEL + Math.floor(hash2(cx, cy, 107) * CEL) - ox,
        py = cy * CEL + Math.floor(hash2(cx, cy, 109) * CEL) - oy;
      if (agua) {
        // brilho de sol na água: um risco horizontal curto que aparece e some
        lg.globalCompositeOperation = "lighter";
        lg.fillStyle = noite ? "#cfe0ff" : "#fffbe6";
        lg.globalAlpha = a * (noite ? 0.6 : 0.8);
        lg.fillRect(px - (a > 0.5 ? 1 : 0), py, a > 0.5 ? 3 : 1, 1);
        lg.globalCompositeOperation = "source-over";
      } else estrela(px, py, a, "#eef8ff");
      if (++n > 40) return;
    }
}
// reflexo planar das luzes na água: a tocha acesa perto da água deixa um risco de luz que ondula na superfície
function reflexosAgua(ox: number, oy: number) {
  const C = J.cena!;
  if (C.kit.submerso) return;
  let n = 0;
  for (const p of C.lista) {
    if (p.morto || !(p.tipo === "luz" || p.queima > 0)) continue;
    if (p.x < ox - 20 || p.x > ox + VW + 20 || p.y < oy - 40 || p.y > oy + VH + 40) continue;
    for (let dy = 6; dy <= 30; dy += 8) {
      const t = soloNatural(Math.floor(p.x / CEL), Math.floor((p.y + dy) / CEL));
      if (t !== "agua") continue;
      const on = Math.sin(J.t * 2.3 + p.x) * 1.2,
        x = p.x - ox + on,
        y = p.y + dy - oy + 8,
        a = 0.22 + 0.06 * Math.sin(J.t * 7 + p.y);
      lg.globalCompositeOperation = "lighter";
      lg.globalAlpha = a;
      lg.drawImage(bolhaCor(C, "#ffc880"), x - 4, y - 12, 8, 24);
      lg.globalAlpha = a * 0.8;
      lg.fillStyle = "#fff0c8";
      for (let i = 0; i < 4; i++) {
        const yy = Math.round(y - 8 + i * 4),
          ww = 3 - (i % 2);
        lg.fillRect(Math.round(x - ww / 2 + Math.sin(J.t * 5 + i * 1.7) * 1.2), yy, ww, 1);
      }
      lg.globalCompositeOperation = "source-over";
      lg.globalAlpha = 1;
      break;
    }
    if (++n > 6) break;
  }
}

// ================================================================ 4) marcas no chão (decalques) e interações
const QUEIMA = 0,
  RAIO = 1,
  GEADA = 2,
  MOLHADO = 3,
  POCA = 4;
const DUR_DEC = [7, 6, 9, 6, 8];
// t0 pode ficar no futuro: o queimado espera o clarão do golpe apagar (ent = segundos para aparecer)
type Decalque = { k: number; x: number; y: number; v: number; t0: number; dur: number; esc: number; ent: number };
const DEC: Decalque[] = [];
const DEC_MAX = 40;
let nDec = 0,
  decSujo = true,
  tUltDec = -9,
  orcDec = 6,
  contaGolpe = 0;
// carimbos: assados uma vez (3 variações por tipo), na grade do mundo (1 px = 1 px de mundo), já achatados no chão
const CARIMBO: HTMLCanvasElement[][] = [];
let CARIMBO_LUZ: HTMLCanvasElement[] = [];
function carimbo(k: number, v: number) {
  if (!CARIMBO[k]) CARIMBO[k] = [];
  let c = CARIMBO[k][v];
  if (c) return c;
  c = assarCarimbo(k, v, false);
  CARIMBO[k][v] = c;
  return c;
}
function carimboLuz(v: number) {
  let c = CARIMBO_LUZ[v];
  if (c) return c;
  c = assarCarimbo(RAIO, v, true);
  CARIMBO_LUZ[v] = c;
  return c;
}
// carimbos assados a KC px por pixel de mundo, com borda macia em degradê (desenhados com suavização: a marca é luz e mancha, não bloco)
const KC = 3;
// poças em 3 tamanhos (variação v = forma + 3 × tamanho): desenhadas sem escala, para a borda ficar na grade do mundo
const POCA_RB = [5, 6.5, 8],
  POCA_R0 = [9, 11, 13];
function vPoca(d: Decalque) {
  return (d.v % 3) + 3 * (d.esc < 0.95 ? 0 : d.esc < 1.2 ? 1 : 2);
}
/** tamanho do carimbo em pixels de mundo */
function tamC(c: HTMLCanvasElement) {
  return c.width / KC;
}
function assarCarimbo(k: number, v: number, luz: boolean) {
  const R0 = k === RAIO ? 11 : k === GEADA ? 9 : k === POCA ? POCA_R0[Math.floor(v / 3)] : 8,
    T = R0 * 2 + 1,
    c = document.createElement("canvas");
  c.width = c.height = T * KC;
  c._suave = true;
  const g = c.getContext("2d")!,
    sem = 211 + k * 17 + v * 5,
    cx = T / 2,
    cy = T / 2;
  g.scale(KC, KC);
  g.lineCap = "round";
  g.lineJoin = "round";
  const rgba = (r: number, gg: number, b: number, a: number) => `rgba(${r},${gg},${b},${a})`;
  // mancha orgânica: alguns discos achatados e deslocados, cada um em degradê até zero na borda
  const mancha = (r: number, gg: number, b: number, a: number, rr: number, achata: number, n: number, nucleo = 0.35) => {
    for (let i = 0; i < n; i++) {
      const an = hash2(i, v, sem) * 6.283,
        dd = i === 0 ? 0 : rr * (0.2 + 0.25 * hash2(i, 3, sem)),
        x = cx + Math.cos(an) * dd,
        y = cy + Math.sin(an) * dd * achata,
        r0 = rr * (i === 0 ? 0.85 : 0.5 + 0.25 * hash2(i, 5, sem));
      g.save();
      g.translate(x, y);
      g.scale(1, achata);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, r0);
      gr.addColorStop(0, rgba(r, gg, b, a));
      gr.addColorStop(nucleo, rgba(r, gg, b, a * 0.8));
      gr.addColorStop(0.75, rgba(r, gg, b, a * 0.3));
      gr.addColorStop(1, rgba(r, gg, b, 0));
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, r0, 0, 6.283);
      g.fill();
      g.restore();
    }
  };
  // risco quebrado do centro para fora (rachadura do raio), afinando e com um galho
  const risco = (ang: number, L: number, cor: string, lw: number) => {
    let x = cx,
      y = cy,
      an = ang;
    const pts: number[][] = [[x, y]];
    for (let i = 0; i < L; i += 1.5) {
      an += (hash2(Math.round(i * 2), Math.round(ang * 100), sem) - 0.5) * 1.1;
      x += Math.cos(an) * 1.5;
      y += Math.sin(an) * 1.05;
      pts.push([x, y]);
    }
    g.strokeStyle = cor;
    for (let i = 1; i < pts.length; i++) {
      g.lineWidth = lw * (1 - (i / pts.length) * 0.7);
      g.beginPath();
      g.moveTo(pts[i - 1][0], pts[i - 1][1]);
      g.lineTo(pts[i][0], pts[i][1]);
      g.stroke();
    }
    const m = pts[Math.floor(pts.length / 2)];
    if (m) {
      const ba = an + (hash2(v, Math.round(ang * 10), sem) > 0.5 ? 0.9 : -0.9);
      g.lineWidth = lw * 0.45;
      g.beginPath();
      g.moveTo(m[0], m[1]);
      g.lineTo(m[0] + Math.cos(ba) * L * 0.3, m[1] + Math.sin(ba) * L * 0.21);
      g.stroke();
    }
  };
  if (k === QUEIMA) {
    // fuligem: mancha escura e quente, macia, mais densa no meio
    mancha(34, 20, 12, 0.44, R0, 0.66, 5, 0.2);
    mancha(14, 8, 5, 0.62, R0 * 0.6, 0.66, 3, 0.3);
  } else if (k === RAIO) {
    const n = 5 + v;
    if (!luz) {
      // chamuscado azulado, não sulco: o miolo preto e os riscos quase pretos liam como rachadura (e furavam a neve)
      mancha(70, 84, 116, 0.18, R0 * 0.85, 0.7, 3); // vidrado frio em volta: lê na neve e no piso escuro
      mancha(34, 38, 56, 0.46, 4.2, 0.7, 2, 0.4);
    } else mancha(200, 226, 255, 0.7, 3.2, 0.7, 1, 0.3);
    for (let i = 0; i < n; i++)
      risco(
        (i / n) * 6.283 + hash2(i, v, sem) * 0.8,
        R0 - 1 - hash2(i, 5, sem) * 4,
        luz ? "rgba(214,234,255,0.9)" : "rgba(40,46,74,0.56)",
        luz ? 1.1 : 0.7
      );
  } else if (k === GEADA) {
    // geada: véu azul frio por baixo (branco sobre neve branca sumia), cristais com um fio de sombra azul e brilho fino na borda
    mancha(120, 168, 214, 0.2, R0, 0.7, 4, 0.45);
    mancha(220, 240, 252, 0.26, R0 * 0.8, 0.7, 3);
    for (const [cor, dy] of [
      ["rgba(70,118,170,0.38)", 0.45],
      ["rgba(246,252,255,0.8)", 0]
    ] as [string, number][]) {
      g.strokeStyle = cor;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 6.283 + v * 0.3,
          L = R0 - 1.5,
          ex = cx + Math.cos(a) * L,
          ey = cy + Math.sin(a) * L * 0.7 + dy;
        g.lineWidth = 0.6;
        g.beginPath();
        g.moveTo(cx, cy + dy);
        g.lineTo(ex, ey);
        g.stroke();
        g.lineWidth = 0.45;
        for (const f of [0.45, 0.7])
          for (const sg of [-1, 1]) {
            const px = cx + Math.cos(a) * L * f,
              py = cy + Math.sin(a) * L * f * 0.7 + dy;
            g.beginPath();
            g.moveTo(px, py);
            g.lineTo(px + Math.cos(a + sg * 0.9) * 1.8, py + Math.sin(a + sg * 0.9) * 1.26);
            g.stroke();
          }
      }
    }
    // borda: fio azul por fora e fio claro por dentro, em arcos quebrados (não um anel fechado)
    for (let i = 0; i < 3; i++) {
      const a0 = (i / 3) * 6.283 + v * 0.7 + hash2(i, v, sem) * 0.6,
        a1 = a0 + 0.5 + hash2(i, 9, sem) * 0.4;
      g.lineWidth = 0.4;
      g.strokeStyle = "rgba(96,146,200,0.32)";
      g.beginPath();
      g.ellipse(cx, cy, R0 - 0.6, (R0 - 0.6) * 0.7, 0, a0, a1);
      g.stroke();
      g.strokeStyle = "rgba(240,250,255,0.55)";
      g.beginPath();
      g.ellipse(cx, cy, R0 - 1.3, (R0 - 1.3) * 0.7, 0, a0 + 0.08, a1 - 0.08);
      g.stroke();
    }
  } else if (k === MOLHADO) {
    mancha(10, 22, 34, 0.3, R0, 0.62, 4);
    mancha(200, 228, 255, 0.22, 1.6, 0.6, 1);
  } else {
    // poça: superfície plana e molhada, desenhada pixel a pixel na grade do mundo (borda irregular em degraus de 1 px).
    // Água translúcida (a neve aparece por baixo), o céu refletido numa faixa diagonal larga, uma sombra fina na margem
    // de cima (a água fica abaixo da neve) e um anel largo de neve encharcada, cinza-azulado, em volta. Sem lábio claro
    // nem risco de brilho: os dois davam volume de pedra
    const Rb = POCA_RB[Math.floor(v / 3)],
      f1 = hash2(v, 1, sem) * 6.283,
      f2 = hash2(v, 2, sem) * 6.283,
      borda = (i: number, j: number) => {
        const dx = i + 0.5 - cx,
          dy = (j + 0.5 - cy) / 0.6,
          an = Math.atan2(dy, dx),
          rad = Rb * (1 + 0.16 * Math.sin(2 * an + f1) + 0.09 * Math.sin(3 * an + f2) + (hash2(i, j, sem) - 0.5) * 0.12);
        return Math.hypot(dx, dy) / rad; // < 1 dentro da água
      },
      px = (i: number, j: number, cor: string) => {
        g.fillStyle = cor;
        g.fillRect(i, j, 1, 1);
      };
    g.setTransform(KC, 0, 0, KC, 0, 0);
    for (let j = 0; j < T; j++)
      for (let i = 0; i < T; i++) {
        const e = borda(i, j);
        if (e >= 1) {
          if (e < 1.6) px(i, j, rgba(92, 112, 138, +(0.36 * (1 - (e - 1) / 0.6)).toFixed(3))); // neve encharcada
          continue;
        }
        px(i, j, "rgba(36,70,110,0.35)"); // água: a neve aparece por baixo
        // céu refletido: faixa diagonal larga, mais clara no meio
        const u = (i + 0.5 - cx + (j + 0.5 - cy) * 1.1) / Rb,
          fx = Math.abs(u + 0.1);
        if (fx < 0.42) px(i, j, fx < 0.28 ? "rgba(206,230,250,0.42)" : "rgba(206,230,250,0.2)");
        // margem de cima afundada: o primeiro pixel de água abaixo da neve fica na sombra da borda
        if (borda(i, j - 1) >= 1) px(i, j, "rgba(30,48,72,0.38)");
      }
  }
  return c;
}
/** o clarão mais demorado que ainda cobre (x, y): quanto falta para ele apagar (o brilho é somado por cima da marca, e a
 *  fuligem escura no meio do halo aparecia como um buraco no clarão) */
function restoClarao(x: number, y: number) {
  let r = 0;
  for (const f of J.flashes || []) {
    const dx = x - f.x,
      dy = y - f.y,
      alc = f.r * 1.2;
    if (dx * dx + dy * dy < alc * alc) r = Math.max(r, f.max - f.t);
  }
  return r > 0 ? r + 0.12 : 0; // mais a cauda do halo da explosão
}
function novoDec(k: number, x: number, y: number, esc: number) {
  const atraso = k === QUEIMA ? restoClarao(x, y) : 0;
  // perto de uma marca do mesmo tipo: renova e cresce um pouco (não empilha)
  for (let i = 0; i < nDec; i++) {
    const d = DEC[i];
    if (d.k === k && Math.abs(d.x - x) < 7 && Math.abs(d.y - y) < 5) {
      // já à vista: segue inteira (antes apagava e reacendia a cada golpe); ainda esperando: espera o clarão novo também
      const idade = J.t - d.t0;
      d.t0 = idade >= d.ent ? J.t - d.ent : Math.max(d.t0, J.t + atraso);
      d.esc = Math.min(1.35, d.esc + 0.08);
      if (k === POCA) d.v = vPoca(d);
      decSujo = true;
      return;
    }
  }
  let d: Decalque;
  if (nDec < DEC_MAX) {
    d = DEC[nDec] || (DEC[nDec] = { k: 0, x: 0, y: 0, v: 0, t0: 0, dur: 0, esc: 1, ent: 0.12 });
    nDec++;
  } else {
    // cheio: sai a marca mais velha
    let m = 0;
    for (let i = 1; i < nDec; i++) if (DEC[i].t0 < DEC[m].t0) m = i;
    d = DEC[m];
  }
  d.k = k;
  d.x = Math.round(x);
  d.y = Math.round(y);
  d.v = Math.floor(hash2(d.x, d.y, 7) * 3);
  d.t0 = J.t + atraso;
  d.ent = atraso > 0 ? 0.35 : 0.12; // depois do clarão a fuligem assenta devagar
  d.dur = DUR_DEC[k];
  d.esc = esc;
  if (k === POCA) d.v = vPoca(d);
  decSujo = true;
}
// solo de uma célula só para ler (soloEm também apaga e troca registros vencidos; aqui nada do mapa é escrito)
function soloLido(x: number, y: number) {
  const cx = Math.floor(x / CEL),
    cy = Math.floor(y / CEL),
    m = J.solo.size ? J.solo.get(cx + "," + cy) : undefined;
  return m && m.ate > J.t ? m.t : soloNatural(cx, cy);
}
/** um golpe de elemento aconteceu em (x, y) (chamado pelas partículas de elemento: golpes, explosões, reações) */
export function marcarElemento(x: number, y: number, el: Elemento, n: number) {
  if (!ligado() || (el !== "fogo" && el !== "raio" && el !== "agua")) return;
  passoVivo();
  const P = J.jogador;
  if (Math.abs(x - P.x) > VW * 0.6 || Math.abs(y - P.y) > VH * 0.6) return;
  const forte = n >= 6;
  // golpe comum (2 partículas): só um a cada quatro deixa marca, e no máximo 6 marcas novas por segundo
  if (!forte && ++contaGolpe % 4) return;
  // orçamento de marcas: enche 7 por segundo, até 6 guardadas (golpes fortes juntos marcam; a horda não cobre o chão)
  orcDec = Math.min(6, orcDec + (J.t - tUltDec) * 7);
  tUltDec = J.t;
  if (orcDec < 1) return;
  orcDec--;
  const yc = y + (forte ? 0 : 4),
    solo = soloLido(x, yc);
  if (el === "fogo") {
    // fogo em gelo: vapor e poça em vez de queimado; gelo do cenário por perto derrete
    const C = J.cena!;
    for (const p of C.lista) {
      if (p.morto || !(p.tipo === "gelo" || p.congela > 0)) continue;
      if (Math.abs(p.x - x) < 26 && Math.abs(p.y - yc) < 20) esquentarGelo(p, forte ? 0.7 : 0.35);
    }
    if (solo === "gelo" || frio()) {
      // fogo na neve e no gelo: derrete (poça e vapor), não queima
      novoDec(POCA, x, yc, forte ? 1.35 : 0.8); // sempre água parada (a mancha molhada lia como borrão cinza na neve)
      for (let i = 0; i < (forte ? 3 : 2); i++) novaPart(VAPOR, x + (i - 1) * 4, yc - 1, 1 + i * 2);
    } else if (solo !== "agua") novoDec(QUEIMA, x, yc, forte ? 1.4 : 0.85);
    else novaPart(VAPOR, x, yc, 1);
  } else if (el === "raio") {
    if (solo !== "agua") novoDec(RAIO, x, yc, forte ? 1.3 : 0.75);
  } else if (el === "agua") {
    if (frio() || solo === "gelo") novoDec(GEADA, x, yc, forte ? 1.4 : 0.9);
    else if (solo !== "agua" && (forte || contaGolpe % 8 === 0)) novoDec(MOLHADO, x, yc, forte ? 1 : 0.8);
  }
}
// canvas de chão: as marcas são carimbadas nele (1 px = 1 px de mundo) e ele é desenhado em blocos, só onde há marca
let DCV: HTMLCanvasElement | null = null,
  DG: CanvasRenderingContext2D | null = null,
  dAx = 0,
  dAy = 0,
  tRedesenho = -9;
const MARG = 48,
  BLOCO = 64, // em pixels de mundo
  DK = 2; // pixels do canvas de marcas por pixel de mundo
let blocos: Uint8Array = new Uint8Array(0),
  bCols = 0,
  bRows = 0;
function alfaDec(d: Decalque, idade: number) {
  const q = idade / d.dur;
  if (q >= 1 || idade <= 0) return 0;
  const ent = Math.min(1, idade / d.ent);
  return ent * (q < 0.55 ? 1 : 1 - (q - 0.55) / 0.45);
}
function redesenharDec(ox: number, oy: number) {
  const w = VW + MARG * 2,
    h = VH + MARG * 2;
  if (!DCV) {
    DCV = document.createElement("canvas");
    DG = DCV.getContext("2d");
  }
  if (!DG) return;
  if (DCV.width !== w * DK || DCV.height !== h * DK) {
    DCV.width = w * DK;
    DCV.height = h * DK;
  }
  dAx = ox - MARG;
  dAy = oy - MARG;
  bCols = Math.ceil(w / BLOCO);
  bRows = Math.ceil(h / BLOCO);
  if (blocos.length < bCols * bRows) blocos = new Uint8Array(bCols * bRows);
  else blocos.fill(0);
  DG.setTransform(1, 0, 0, 1, 0, 0);
  DG.globalCompositeOperation = "source-over";
  DG.globalAlpha = 1;
  DG.clearRect(0, 0, DCV.width, DCV.height);
  DG.imageSmoothingEnabled = true;
  DG.setTransform(DK, 0, 0, DK, 0, 0);
  for (let i = 0; i < nDec; i++) {
    const d = DEC[i],
      idade = J.t - d.t0;
    let a = alfaDec(d, idade);
    // a geada derrete: na segunda metade vira uma mancha molhada que seca
    let k = d.k;
    if (k === GEADA && idade > d.dur * 0.5) {
      const q = (idade - d.dur * 0.5) / (d.dur * 0.5);
      if (q < 0.5) {
        DG.globalAlpha = Math.round((1 - q * 2) * a * 8) / 8;
        desenharCarimbo(d, GEADA);
      }
      k = MOLHADO;
      a = Math.min(1, q * 2.5) * (1 - q);
    }
    a = Math.round(a * 10) / 10; // degraus de 10%: o canvas só é refeito quando muda
    if (a <= 0) continue;
    DG.globalAlpha = a;
    desenharCarimbo(d, k);
  }
  DG.globalAlpha = 1;
  decSujo = false;
}
function desenharCarimbo(d: Decalque, k: number) {
  if (!DG) return;
  const poca = k === POCA, // a poça já vem no tamanho certo: sem escala e em pixel inteiro (grade do mundo)
    c = carimbo(k, d.v),
    s = tamC(c) * (poca ? 1 : d.esc),
    x = poca ? Math.round(d.x - s / 2) - dAx : d.x - dAx - s / 2,
    y = poca ? Math.round(d.y - s / 2) - dAy : d.y - dAy - s / 2;
  DG.drawImage(c, x, y, s, s);
  // marca os blocos cobertos
  const b0 = Math.max(0, Math.floor(x / BLOCO)),
    b1 = Math.min(bCols - 1, Math.floor((x + s) / BLOCO)),
    l0 = Math.max(0, Math.floor(y / BLOCO)),
    l1 = Math.min(bRows - 1, Math.floor((y + s) / BLOCO));
  for (let by = l0; by <= l1; by++) for (let bx = b0; bx <= b1; bx++) blocos[by * bCols + bx] = 1;
}
/** logo depois do solo (chão com fogo, água, gelo): as marcas dos golpes */
export function desenharMarcasChao(ox: number, oy: number) {
  if (!ligado()) return;
  passoVivo();
  // tira as vencidas
  for (let i = 0; i < nDec; i++)
    if (J.t - DEC[i].t0 >= DEC[i].dur) {
      nDec--;
      const t = DEC[i];
      DEC[i] = DEC[nDec];
      DEC[nDec] = t;
      i--;
      decSujo = true;
    }
  poçasDeLuz(ox, oy);
  nevoaFria(ox, oy);
  lavaRespira(ox, oy);
  if (!nDec) return;
  // a vista saiu da folga do canvas (ou andou mais de 3/4 dela): ancora de novo
  const mudou =
    !DCV || Math.abs(ox - MARG - dAx) > MARG * 0.75 || Math.abs(oy - MARG - dAy) > MARG * 0.75 || DCV.width !== (VW + MARG * 2) * DK;
  if (decSujo || mudou || J.t - tRedesenho > 0.15) {
    redesenharDec(ox, oy);
    tRedesenho = J.t;
  }
  if (!DCV) return;
  lg.save();
  lg.globalAlpha = 1;
  lg.globalCompositeOperation = "source-over";
  lg.imageSmoothingEnabled = true;
  const Wm = DCV.width / DK,
    Hm = DCV.height / DK;
  for (let by = 0; by < bRows; by++)
    for (let bx = 0; bx < bCols; bx++) {
      if (!blocos[by * bCols + bx]) continue;
      const sx = bx * BLOCO,
        sy = by * BLOCO,
        sw = Math.min(BLOCO, Wm - sx),
        sh = Math.min(BLOCO, Hm - sy);
      lg.drawImage(DCV, sx * DK, sy * DK, sw * DK, sh * DK, dAx + sx - ox, dAy + sy - oy, sw, sh);
    }
  lg.restore();
}

// ================================================================ passo e passes de desenho
function atualizarVivo(dt: number) {
  const C = J.cena;
  if (!C) return;
  atualizarParts(dt);
  // gelo volta devagar
  for (let i = DERRETE.length - 1; i >= 0; i--) {
    const d = DERRETE[i];
    d.m -= dt * 0.1;
    if (d.p.morto || d.m <= 0) {
      DERRETE.splice(i, 1);
      continue;
    }
    // gotejar: uma gota a cada ~0,4 s do pé do bloco, vapor de vez em quando
    if (hash2(Math.floor(J.t * 2.5), Math.round(d.p.x), 41) < d.m * 0.5 * dt * 60 * 0.08)
      novaPart(GOTA, d.p.x + (hash2(Math.floor(J.t * 7), 3, 43) - 0.5) * 8, d.p.y + 2, 6 + hash2(Math.floor(J.t * 5), 5, 47) * 4);
    if (d.m > 0.4 && hash2(Math.floor(J.t * 3), Math.round(d.p.y), 49) < dt * 2) novaPart(VAPOR, d.p.x, d.p.y - 8, 6);
  }
  // relâmpagos novos do clima: marca queimada grande e luz no chão
  for (const r of C.raios) {
    if (raiosVistos.has(r)) continue;
    raiosVistos.add(r);
    const fim = r.pts[r.pts.length - 1];
    if (!fim) continue;
    luzRaio.x = fim[0];
    luzRaio.y = fim[1];
    luzRaio.t = J.t;
    novoDec(RAIO, fim[0], fim[1], 1.35);
  }
  // relâmpago ao longe nos reinos de tempestade (só com efeitos completos)
  if (C.kit.relampago && !efeitosReduzidos() && QUAL >= 2) {
    tRelampLonge -= dt;
    if (tRelampLonge <= 0) {
      nLonge++;
      tRelampLonge = 7 + hash2(nLonge, 3, 53) * 9;
      pulsoLonge = J.t;
    }
  }
  // calor no ar do piso quente: brasas sobem das fendas de lava (pontos sorteados por hash na vista, só onde a máscara é quente)
  const pc = piso();
  if (pc && pc.cv && pc.suave && EMISSIVO.has(pc.cv)) {
    const em = EMISSIVO.get(pc.cv),
      qt = em ? QUENTE.get(em) : undefined;
    if (em && qt) {
      const TC = pc.tam || pc.cv.width,
        m = em.width,
        P = J.jogador;
      nLava += dt * (QUAL >= 2 ? 14 : 6);
      while (nLava >= 1) {
        nLava--;
        const s2 = ++semLava,
          wx = P.x + (hash2(s2, 1, 141) - 0.5) * VW,
          wy = P.y + (hash2(s2, 2, 143) - 0.5) * VH,
          tx = Math.floor(((((wx % TC) + TC) % TC) / TC) * m),
          ty = Math.floor(((((wy % TC) + TC) % TC) / TC) * m);
        if (qt[ty * m + tx]) novaPart(BRASA, wx, wy, 0);
      }
    }
  }
  // brasas raras das tochas: cada tocha solta uma a cada ~1 a 2 s
  let nt = 0;
  for (const p of C.lista) {
    if (p.morto || p.tipo !== "luz") continue;
    const pc = POS_CHAMA.get(p);
    if (!pc || J.t - pc.t > 0.2) continue;
    if (++nt > 8) break;
    const per = 0.45 + hash2(Math.round(p.x), Math.round(p.y), 61) * 0.5,
      a = Math.floor((J.t - dt) / per + p.x * 0.013),
      b = Math.floor(J.t / per + p.x * 0.013);
    if (b !== a) novaPart(BRASA, pc.x + (hash2(b, 1, 63) - 0.5) * 4, pc.y + 4, 4);
  }
}
// ---------------------------------------------------------------- poça de luz quente no chão em volta de tochas, braseiros e fogo
// desenhada junto do chão (antes dos objetos): só o chão esquenta; o raio é ~3 vezes o objeto e tremula com a chama
function poçasDeLuz(ox: number, oy: number) {
  const C = J.cena!,
    noite = !!((UNIV[R.universo] || {}).luz || {}).noite,
    op = lg.globalCompositeOperation;
  let n = 0;
  lg.globalCompositeOperation = "lighter";
  for (const p of C.lista) {
    if (p.morto || !(p.tipo === "luz" || p.queima > 0)) continue;
    if (p.x < ox - 80 || p.x > ox + VW + 80 || p.y < oy - 60 || p.y > oy + VH + 80) continue;
    if (++n > 8) break;
    const f = tremula(p.x, (p.x * 0.37 + p.y * 0.11) % 6.28),
      r = (p.tipo === "luz" ? 62 : 44) * (1 + 0.05 * f),
      x = p.x - ox,
      y = p.y + p.r * 0.6 - oy,
      a = (noite ? 0.34 : 0.19) * (1 + 0.16 * f);
    lg.globalAlpha = a;
    lg.drawImage(bolhaCor(C, "#ff9a3c"), x - r, y - r * 0.62, r * 2, r * 1.24);
    lg.globalAlpha = a * 0.8;
    lg.drawImage(bolhaCor(C, "#ffd890"), x - r * 0.42, y - r * 0.26, r * 0.84, r * 0.52);
  }
  lg.globalAlpha = 1;
  lg.globalCompositeOperation = op;
}
// ---------------------------------------------------------------- lava que respira: a máscara quente do piso somada por cima do chão
// (QUAL 2): as fendas ganham brilho que pulsa devagar e um halo; o mapa de luz faz o resto na escuridão
let lvPat: CanvasPattern | null = null,
  lvC: HTMLCanvasElement | null = null;
function lavaRespira(ox: number, oy: number) {
  const pc = piso();
  if (QUAL < 2 || !pc || !pc.cv || !pc.suave || !EMISSIVO.has(pc.cv)) return;
  const m = EMISSIVO.get(pc.cv);
  if (!m) return;
  if (!lvPat || lvC !== m) {
    lvPat = lg.createPattern(m, "repeat");
    lvC = m;
  }
  if (!lvPat) return;
  const TC = pc.tam || pc.cv.width,
    e = TC / m.width,
    px = ((ox % TC) + TC) % TC,
    py = ((oy % TC) + TC) % TC,
    resp = efeitosReduzidos() ? 0.3 : 0.3 + 0.16 * Math.sin(J.t * 1.6) + 0.06 * Math.sin(J.t * 3.7 + 1),
    suave = lg.imageSmoothingEnabled;
  lg.save();
  lg.imageSmoothingEnabled = true;
  lg.globalCompositeOperation = "lighter";
  lg.globalAlpha = resp;
  lg.translate(-px, -py);
  lg.scale(e, e);
  lg.fillStyle = lvPat;
  lg.fillRect(0, 0, (VW + TC + 2) / e, (VH + TC + 2) / e);
  lg.restore();
  lg.imageSmoothingEnabled = suave;
}
// ---------------------------------------------------------------- névoa fria baixa nos reinos gelados: bancos claros que deslizam no chão
function nevoaFria(ox: number, oy: number) {
  if (!frio() || QUAL < 2) return;
  const C = J.cena!,
    Z = 150,
    c0 = Math.floor((ox - Z) / Z),
    c1 = Math.floor((ox + VW + Z) / Z),
    r0 = Math.floor((oy - Z) / Z),
    r1 = Math.floor((oy + VH + Z) / Z);
  for (let cy = r0; cy <= r1; cy++)
    for (let cx = c0; cx <= c1; cx++) {
      const h = hash2(cx, cy, 131);
      if (h > 0.38) continue; // poucos bancos (custo de preenchimento), mais visíveis
      const w = 120 + h * 90,
        x = cx * Z + hash2(cx, cy, 133) * Z + Math.sin(J.t * 0.12 + h * 9) * 30 + J.t * 3 - ox,
        y = cy * Z + hash2(cx, cy, 137) * Z - oy;
      if (x + w < 0 || x - w > VW || y + 30 < 0 || y - 30 > VH) continue;
      lg.globalAlpha = 0.15 + 0.04 * Math.sin(J.t * 0.5 + h * 6);
      lg.drawImage(bolhaCor(C, "#dcefff"), x - w / 2, y - w * 0.14, w, w * 0.28);
    }
  lg.globalAlpha = 1;
}
// ---------------------------------------------------------------- ar quente acima da chama: fatias da tela deslocadas de leve (QUAL 2)
// o recorte vai antes para um canvas pequeno criado uma vez (desenhar o canvas nele mesmo obriga o navegador a copiar a tela toda)
let calorCv: HTMLCanvasElement | null = null,
  calorG: CanvasRenderingContext2D | null = null;
function calorAcima(ox: number, oy: number) {
  const C = J.cena!;
  let n = 0;
  const T = lg.getTransform(),
    cv = lg.canvas;
  for (const p of C.lista) {
    if (p.morto || p.tipo !== "luz") continue;
    const pc = POS_CHAMA.get(p);
    if (!pc || J.t - pc.t > 0.2) continue;
    if (++n > 2) break;
    const sx = Math.round(T.a * (pc.x - 7 - ox) + T.e),
      sy = Math.round(T.d * (pc.y - 22 - oy) + T.f),
      sw = Math.round(T.a * 14),
      sh = Math.round(T.d * 20),
      fat = 8,
      fh = sh / fat;
    if (sx < 0 || sy < 0 || sx + sw > cv.width || sy + sh > cv.height || sw < 2 || sh < fat) continue;
    if (!calorCv || calorCv.width < sw || calorCv.height < sh) {
      calorCv = document.createElement("canvas");
      calorCv.width = Math.max(sw, calorCv ? calorCv.width : 0);
      calorCv.height = Math.max(sh, calorCv ? calorCv.height : 0);
      calorG = calorCv.getContext("2d");
    }
    if (!calorG) return;
    calorG.clearRect(0, 0, sw, sh);
    calorG.drawImage(cv, sx, sy, sw, sh, 0, 0, sw, sh);
    lg.save();
    lg.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < fat; i++) {
      const y = Math.round(i * fh),
        hh = Math.max(1, Math.round((i + 1) * fh) - y),
        d = Math.round(Math.sin(J.t * 9 + i * 1.3 + p.x) * T.a * 0.55 * (i / fat)); // mais forte perto da chama (embaixo)
      if (d) lg.drawImage(calorCv, 0, y, sw, hh, sx + d, sy + y, sw, hh);
    }
    lg.restore();
  }
}
/** depois do ar do cenário (fumaça, névoa), antes da escuridão: vapor e gotas */
export function desenharVivoAr(ox: number, oy: number) {
  if (!ligado()) return;
  passoVivo();
  const C = J.cena!;
  if (QUAL >= 2 && !efeitosReduzidos()) calorAcima(ox, oy);
  for (let i = 0; i < nPart; i++) {
    const p = PARTS[i],
      q = p.vida / p.max;
    if (p.k === VAPOR) {
      const r = 3 + (1 - q) * 8,
        a = Math.sin(q * Math.PI) * 0.42;
      lg.globalAlpha = a;
      lg.drawImage(bolhaCor(C, "#eef4fa"), p.x - ox - r, p.y - p.z - oy - r, r * 2, r * 2);
    } else if (p.k === GOTA) {
      lg.globalAlpha = 0.85;
      lg.fillStyle = "#cfeeff";
      lg.fillRect(Math.round(p.x - ox), Math.round(p.y - p.z - oy), 1, p.vz < -40 ? 2 : 1);
    } else if (p.k === ONDA) {
      const r = 1 + (1 - q) * 3;
      lg.globalAlpha = q * 0.55;
      lg.strokeStyle = "#cfeeff";
      lg.lineWidth = 0.6;
      lg.beginPath();
      lg.ellipse(p.x - ox, p.y - oy, r, r * 0.45, 0, 0, Math.PI * 2);
      lg.stroke();
    }
  }
  lg.globalAlpha = 1;
  lg.lineWidth = 1;
}
/** passe aditivo (depois da escuridão): brasas, brilho do raio recente, brilhos na água e na neve, reflexos */
export function desenharVivoLuz(ox: number, oy: number) {
  if (!ligado()) return;
  passoVivo();
  const op = lg.globalCompositeOperation;
  lg.globalCompositeOperation = "lighter";
  // brasas: sobem, balançam e esfriam (amarelo, laranja, vermelho)
  for (let i = 0; i < nPart; i++) {
    const p = PARTS[i];
    if (p.k !== BRASA) continue;
    const q = p.vida / p.max;
    lg.fillStyle = q > 0.6 ? "#ffe08a" : q > 0.3 ? "#ff9a40" : "#d8502c";
    lg.globalAlpha = Math.min(1, q * 2.2) * (0.75 + 0.25 * Math.sin(J.t * 14 + p.f));
    lg.fillRect(Math.round(p.x - ox), Math.round(p.y - p.z - oy), 1, 1);
  }
  // marcas: brasas do queimado e o risco claro do raio nos primeiros instantes
  for (let i = 0; i < nDec; i++) {
    const d = DEC[i],
      idade = J.t - d.t0;
    if (idade < 0) continue; // queimado esperando o clarão apagar
    if (d.k === QUEIMA && idade < 2.6) {
      const a = 1 - idade / 2.6;
      for (let j = 0; j < 3; j++) {
        const bx = d.x + Math.round((hash2(d.x, j, 71) - 0.5) * 8 * d.esc),
          by = d.y + Math.round((hash2(d.y, j, 73) - 0.5) * 5 * d.esc),
          f = 0.6 + 0.4 * Math.sin(J.t * (6 + j * 2.3) + j + d.x);
        lg.globalAlpha = a * f * 0.9;
        lg.fillStyle = idade < 1 ? "#ffc060" : "#ff7a30";
        lg.fillRect(bx - ox, by - oy, 1, 1);
      }
    } else if (d.k === RAIO && idade < 1.2) {
      const c = carimboLuz(d.v),
        s = tamC(c) * d.esc,
        q = 1 - idade / 1.2;
      lg.globalAlpha = q * q * q * 0.95; // o risco claro esfria depressa e some
      const suave = lg.imageSmoothingEnabled;
      lg.imageSmoothingEnabled = true;
      lg.drawImage(c, d.x - s / 2 - ox, d.y - s / 2 - oy, s, s);
      lg.imageSmoothingEnabled = suave;
    }
  }
  lg.globalAlpha = 1;
  lg.globalCompositeOperation = op;
  brilhosChao(ox, oy);
  if (QUAL >= 2) reflexosAgua(ox, oy);
  lg.globalAlpha = 1;
  lg.globalCompositeOperation = op;
}
