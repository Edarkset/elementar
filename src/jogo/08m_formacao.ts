// Elementar · movimento da equipe: onde cada monstro fica em volta do herói e como ele anda até lá.
// O papel da classe decide o lugar (frente na vanguarda, dano físico no flanco, dano mágico na retaguarda, suporte colado no
// herói) e a espécie decide o jeito de andar (voa em curvas, serpenteia, anda pesado, saltita...). Tudo sai do id do monstro
// e do relógio do mapa, sem sorteio: as posições são da simulação (os golpes saem delas) e a regressão continua reproduzível.
//
// - Herói parado e sem inimigo perto: a equipe se abre em roda e gira devagar, cada um com a própria ondulação e pausas curtas
//   "olhando em volta".
// - Herói andando: seguem atrás em leque solto, cada um com o seu atraso e a sua curva (nada de trilho).
// - Com inimigo perto: cada papel toma o seu lugar em relação à ameaça mais próxima; a vanguarda dá investidas curtas.
// - O movimento é em volta do herói (ângulo e distância), então numa virada brusca cada um contorna pelo seu lado e ninguém
//   atravessa o corpo dele. Corpos têm raio pelo tamanho da arte; os monstros se afastam uns dos outros com folga, e os
//   inimigos comuns são empurrados para fora do corpo do herói e dos monstros (sem tirar o contato: o herói ainda é tocado).
import "./08l_cenario_vivo.js"; // ordem de carga: o módulo anterior primeiro (docs/ARQUITETURA.md)
import { estBase, J, L, LINHA, R, SIM } from "./01_nucleo.js";
import { maisProximo } from "./02_combate.js";
import { ALVO_ARTE } from "./07c_cenario_arte.js";

type Andar = "voa" | "serpente" | "pesado" | "saltita" | "fera" | "flutua" | "anda";
type Papel = "frente" | "dano_fisico" | "dano_magico" | "suporte";
/** personalidade de movimento de uma espécie (fixa pelo id e pela linhagem da forma atual) */
interface Jeito {
  andar: Andar;
  /** sentido preferido para girar e contornar o herói: 1 anti-horário, -1 horário */
  lado: number;
  /** ganho de seguimento (1/s): maior = menos atraso */
  k: number;
  /** velocidade angular máxima em volta do herói (rad/s): os pesados viram devagar */
  giro: number;
  /** giro da roda com o herói parado (rad/s) */
  roda: number;
  /** ondulação de lado (px) e a frequência dela (rad/s) */
  onda: number;
  fOnda: number;
  /** sobe e desce (px) dos que voam ou flutuam */
  bob: number;
  /** fase própria (rad) e período das pausas "olhando em volta" (s) */
  fase: number;
  pausa: number;
}

// lugar de cada papel (distância ao centro do herói, px) com inimigo perto e com a área calma
// com inimigo perto a equipe fica junta do lado da ameaça (golpes de elementos diferentes no mesmo grupo = reações):
// vanguarda na frente, flanco e suporte dos dois lados, retaguarda atrás e de lado do herói; os raios deixam um corpo de folga
// entre um e outro (o corpo desenhado mede cerca de 0,9 × a altura da arte)
const RAIO_LUTA: Record<Papel, number> = { frente: 28, dano_fisico: 33, dano_magico: 34, suporte: 27 };
const RAIO_CALMO: Record<Papel, number> = { frente: 27, dano_fisico: 30, dano_magico: 33, suporte: 26 };
// leque atrás do herói andando, pelo lugar na equipe (como na formação antiga: dois nos lados e o terceiro atrás); mais de 3
// (equipe de teste) se espalham em passos iguais
const LEQUE = [[0], [-0.6, 0.6], [-0.78, 0.78, 0]];
// corpo do herói para a equipe: meia largura, meia altura e centro acima do ponto do herói (o desenho vai de 22 px acima a 4 abaixo)
const HEROI_HX = 8.5,
  HEROI_HY = 13,
  HEROI_DY = 9,
  CONTATO_HEROI = 4.5, // corpo do herói para os inimigos: menor que o alcance do contato (e.r + 5), então o toque continua
  FOLGA = 2,
  COLEIRA = 56, // a vanguarda não se afasta mais que isto do herói numa investida
  VEL_MAX = 170, // px/s: um pouco acima do herói correndo, para alcançá-lo
  VEL_INVESTIDA = 240,
  AMEACA = 130; // inimigo mais perto que isto faz a equipe tomar posição de luta

const ANDAR_LINHAGEM: Record<string, Andar> = {
  alados: "voa",
  dragoes: "voa",
  marinhos: "serpente",
  gigantes: "pesado",
  pequeninos: "saltita",
  feras: "fera",
  quimeras: "fera",
  mortos_vivos: "flutua",
  errante: "flutua"
};
// espécies que fogem da regra da linhagem (na forma de filhote e jovem)
const ANDAR_ESPECIE: Record<string, Andar> = {
  long: "serpente",
  ryu: "serpente",
  serpente_emplumada: "serpente",
  amaru: "serpente",
  mumia: "pesado",
  minotauro: "pesado",
  ammit: "pesado",
  jiangshi: "saltita"
};
//               k    giro  roda  onda fOnda bob
const BASE_ANDAR: Record<Andar, number[]> = {
  voa: [4.2, 3.4, 0.55, 6, 1.1, 2.5],
  serpente: [4.0, 3.0, 0.4, 4, 3.2, 0],
  pesado: [2.9, 1.7, 0.2, 0, 0, 0],
  saltita: [5.5, 4.2, 0.5, 1.5, 2, 0],
  fera: [6.0, 4.6, 0.42, 1.2, 1.5, 0],
  flutua: [3.4, 2.5, 0.3, 3.5, 0.8, 2],
  anda: [4.6, 3.2, 0.34, 1, 1.2, 0]
};

function hashTexto(t: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
/** número de 0 a 1 tirado do hash (cada k dá um valor diferente) */
const fracao = (h: number, k: number) => ((Math.imul(h ^ Math.imul(k + 1, 0x9e3779b1), 0x85ebca6b) >>> 0) % 10007) / 10007;
const TAU = Math.PI * 2;
const angulo = (a: number) => a - TAU * Math.floor((a + Math.PI) / TAU); // entre -π e π
const misturaAng = (a: number, b: number, k: number) => a + angulo(b - a) * k;

/** linhagem da forma atual sem mexer em nada (est() do Despertar escolhe ramo temporário; aqui só se lê) */
function linhagemForma(s: Selo) {
  const l = L(s);
  return s.mon!.ramo != null && estBase(s) >= 2 ? l.ramos[s.mon!.ramo].linhagem : l.linhagem;
}
const JEITOS = new Map<string, Jeito>();
export function jeitoDe(s: Selo): Jeito {
  const id = s.mon!.id,
    lin = linhagemForma(s),
    chave = id + ":" + lin;
  let j = JEITOS.get(chave);
  if (j) return j;
  const andar: Andar = (lin === L(s).linhagem && ANDAR_ESPECIE[id]) || ANDAR_LINHAGEM[lin] || "anda",
    b = BASE_ANDAR[andar],
    h = hashTexto(id),
    v = (k: number) => 0.85 + 0.3 * fracao(h, k);
  j = {
    andar,
    lado: fracao(h, 0) < 0.5 ? 1 : -1,
    k: b[0] * v(1),
    giro: b[1] * v(2),
    roda: b[2] * v(3),
    onda: b[3] * v(4),
    fOnda: b[4] * v(5),
    bob: b[5] * v(6),
    fase: fracao(h, 7) * TAU,
    pausa: 5.5 + 3.5 * fracao(h, 8)
  };
  JEITOS.set(chave, j);
  return j;
}
/** meia largura e meia altura do corpo desenhado (px de mundo) e quanto o centro dele fica abaixo de s.y. A arte do estágio mede
 * cerca de 0,9 × ALVO_ARTE de largura e 1 × de altura, centrada em s.y (o pé fica em s.y + alvo/2, 10_desenho); medido nas artes importadas. */
export function corpoSelo(s: Selo) {
  const alvo = ALVO_ARTE[Math.min(3, estBase(s))] * (LINHA[s.mon!.id].ancestral ? 1.15 : 1) * (jeitoDe(s).andar === "pesado" ? 1.05 : 1);
  return { hx: alvo * 0.45, hy: alvo * 0.5, dy: 0 };
}
/** raio do corpo do monstro (px de mundo): metade da largura visível da arte */
export function raioCorpo(s: Selo) {
  return corpoSelo(s).hx;
}
const papelDe = (s: Selo) => ((D.classes[L(s).classe] && D.classes[L(s).classe].papel) || "dano_fisico") as Papel;
/** "distância" normalizada de caixa arredondada (superelipse de grau 4): 1 na borda. Os corpos desenhados são quase retângulos;
 * com círculo ou elipse os cantos das artes se encavalavam nas diagonais */
const norma4 = (x: number, y: number) => Math.sqrt(Math.sqrt(x * x * x * x + y * y * y * y));
/** distância mínima do centro do herói até o centro do monstro na direção a: o corpo do herói é alto (a cabeça fica 22 px acima
 * do ponto do herói), então por cima o monstro fica mais longe do que dos lados e por baixo */
function rMinDir(a: number, c: { hx: number; hy: number; dy: number }) {
  const ax = HEROI_HX + c.hx + FOLGA,
    ay = HEROI_HY + c.hy + FOLGA,
    off = HEROI_DY + c.dy,
    co = Math.cos(a),
    si = Math.sin(a);
  // a borda cruza o raio uma vez só (o centro do herói está dentro): busca binária entre 0 e um valor com folga
  let lo = 0,
    hi = ax + ay + off;
  for (let i = 0; i < 14; i++) {
    const m = (lo + hi) / 2;
    if (norma4((m * co) / ax, (m * si + off) / ay) < 1) lo = m;
    else hi = m;
  }
  return hi;
}
/** afasta dois pontos até os corpos não se tocarem (caixa arredondada com a soma das meias medidas + folga); k = quanto da
 * sobreposição sai */
function afastar(A: Ponto, B: Ponto, ca: { hx: number; hy: number }, cb: { hx: number; hy: number }, k: number, semente: number) {
  const ex = ca.hx + cb.hx + FOLGA,
    ey = ca.hy + cb.hy + FOLGA;
  let dx = B.x - A.x,
    dy = B.y - A.y,
    q = norma4(dx / ex, dy / ey);
  if (q >= 1) return;
  if (q < 0.01) {
    dx = Math.cos(semente) * ex * 0.01;
    dy = Math.sin(semente) * ey * 0.01;
    q = norma4(dx / ex, dy / ey);
  }
  // a norma é homogênea: dividir a diferença por q leva os dois até a borda, cada um metade do caminho
  const f = ((1 / q - 1) / 2) * k;
  A.x -= dx * f;
  A.y -= dy * f;
  B.x += dx * f;
  B.y += dy * f;
}
/** empurra o ponto para fora do corpo do herói, na mesma direção */
function foraDoHeroi(p: Ponto, P: Ponto, c: { hx: number; hy: number; dy: number }, semente: number) {
  let dx = p.x - P.x,
    dy = p.y - P.y,
    d = Math.hypot(dx, dy);
  if (d < 0.01) {
    dx = Math.cos(semente);
    dy = Math.sin(semente);
    d = 1;
  }
  const m = rMinDir(Math.atan2(dy, dx), c);
  if (d < m) {
    p.x = P.x + (dx / d) * m;
    p.y = P.y + (dy / d) * m;
  }
}

// estado do mapa em andamento (zera quando o mapa muda ou o relógio volta)
const estadoNovo = () => ({ j: null as object | null, t: 0, theta: 0, temTheta: false, w: 0, parado: 0, emRoda: false, roda: 0 });
let EST = estadoNovo();

/** move a equipe um quadro (antes dos golpes dela). */
export function moverEquipe(dt: number, P: Ponto) {
  if (EST.j !== J || J.t < EST.t) {
    EST = estadoNovo();
    EST.j = J;
    for (const s of R.selos) {
      s._fInv = null;
      s._fAlvo = null;
      s._fVolta = 0;
      s._fFlanco = 0;
      s._fTroca = 0;
      s._fOlhar = 0;
    }
  }
  EST.t = J.t;
  // o "atrás" do herói gira devagar para o lado oposto ao movimento
  const vel = Math.hypot(J.pvx || 0, J.pvy || 0);
  J.costas = J.costas || { x: 0, y: -1 };
  if (vel > 6 && J.dir) {
    J.costas.x += (-J.dir.x - J.costas.x) * Math.min(1, dt * 2.5);
    J.costas.y += (-J.dir.y - J.costas.y) * Math.min(1, dt * 2.5);
    const m = Math.hypot(J.costas.x, J.costas.y) || 1;
    J.costas.x /= m;
    J.costas.y /= m;
  }
  const eq = R.selos.filter(s => s.mon);
  if (!eq.length) return;
  const t = J.t,
    n = eq.length,
    costas = Math.atan2(J.costas.y, J.costas.x);
  EST.parado = vel < 8 ? EST.parado + dt : 0;
  const parado = EST.parado > 0.35;
  // a ameaça: o inimigo vivo mais perto do herói
  let ameaca: Inimigo | null = null,
    bd = AMEACA * AMEACA;
  for (const e of J.inimigos) {
    if (e.hp <= 0 || e.oculto || e.surgindo > 0) continue;
    const d = (e.x - P.x) ** 2 + (e.y - P.y) ** 2;
    if (d < bd) {
      bd = d;
      ameaca = e;
    }
  }
  if (ameaca) {
    const th = Math.atan2(ameaca.y - P.y, ameaca.x - P.x);
    EST.theta = EST.temTheta ? misturaAng(EST.theta, th, Math.min(1, dt * 3)) : th;
    EST.temTheta = true;
  }
  EST.w += ((ameaca ? 1 : 0) - EST.w) * Math.min(1, dt * (ameaca ? 3 : 1.2));
  // roda: ao parar, cada um fica com a vaga mais perto de onde está (ninguém cruza o outro) e a roda gira devagar
  if (parado && !EST.emRoda) {
    EST.emRoda = true;
    const ang = (s: Selo) => angulo(Math.atan2((s.y ?? P.y) - P.y, (s.x ?? P.x) - P.x) - costas);
    const ord = [...eq].sort((a, b) => ang(a) - ang(b));
    ord.forEach((s, k) => (s._fVaga = k));
    EST.roda = costas + ang(ord[0]);
  } else if (!parado) EST.emRoda = false;
  if (EST.emRoda) {
    const j0 = jeitoDe(eq[0]);
    EST.roda += dt * j0.lado * (eq.reduce((a, s) => a + jeitoDe(s).roda, 0) / n) * 0.9;
  }
  // lado de cada um na luta: a vanguarda fica no meio e os outros se alternam pelos dois lados (o primeiro escolhe pelo jeito)
  const ladoLuta = new Map<Selo, number>();
  {
    let prox = 0;
    for (const s of eq) {
      if (papelDe(s) === "frente") continue;
      if (!prox) prox = jeitoDe(s).lado;
      ladoLuta.set(s, prox);
      prox = -prox;
    }
  }
  const nFrente = eq.filter(s => papelDe(s) === "frente").length;
  let iFrente = 0;
  const w = EST.temTheta ? EST.w : 0,
    antes = eq.map(s => [s.x ?? P.x, s.y ?? P.y]),
    corpos = eq.map(corpoSelo);
  // 1) o alvo de cada um
  const alvos = eq.map((s, i) => {
    const jt = jeitoDe(s),
      papel = papelDe(s),
      c = corpos[i],
      f = jt.fase;
    if (s.x == null || s.y == null) {
      s.x = P.x;
      s.y = P.y;
    }
    // lugar calmo: roda (parado) ou leque atrás (andando)
    let aC: number, rC: number;
    if (EST.emRoda) {
      aC = EST.roda + ((s._fVaga ?? i) * TAU) / n + 0.3 * Math.sin(t * jt.roda * 1.7 + f);
      rC = RAIO_CALMO[papel] + 3 + 2.5 * Math.sin(t * 0.8 * jt.fOnda + f) + (n === 1 ? 2 : 0);
    } else {
      const leque = LEQUE[n - 1];
      aC = costas + (leque ? leque[i] : (i - (n - 1) / 2) * 0.55) + 0.22 * Math.sin(t * (0.6 + 0.25 * jt.k) + f);
      rC = RAIO_CALMO[papel] + (n === 3 && i === 2 ? 11 : 0);
    }
    // lugar de luta, pela ameaça (todos do lado dela: golpes de elementos diferentes no mesmo grupo viram reações)
    let aL = EST.theta;
    const rL = RAIO_LUTA[papel] + (c.hx - 9),
      lado = ladoLuta.get(s) || jt.lado;
    if (papel === "frente") {
      aL += (iFrente - (nFrente - 1) / 2) * 0.75;
      iFrente++;
    } else if (papel === "dano_magico") aL += lado * (2.1 + 0.15 * Math.sin(t * 0.35 + f));
    else if (papel === "suporte")
      aL += lado * 1.25; // colado no herói do lado da luta: o totem do Xamã cai no caminho da horda
    else {
      // flanco: de tempos em tempos (relógio próprio) olha qual lado tem menos inimigos
      if (!s._fFlanco || t >= (s._fTroca || 0)) {
        s._fFlanco = ladoLivre(P, aL, rL, s._fFlanco || lado);
        s._fTroca = t + 7 + jt.pausa * 0.4;
      }
      aL += (ladoLuta.size > 1 ? lado : s._fFlanco) * (1.2 + 0.12 * Math.sin(t * 0.5 + f));
    }
    let at = misturaAng(aC, aL, w),
      rt = rC + (rL - rC) * w,
      k = jt.k,
      giro = jt.giro,
      vMax = VEL_MAX;
    // vanguarda: investida curta até o inimigo logo antes do golpe, e volta
    const cd = s.cd ?? 1;
    if (papel === "frente") {
      if (s._fInv != null) {
        const e = s._fAlvo as Inimigo | null;
        if (!e || e.hp <= 0 || t - s._fInv > 0.7 || cd > (s._fCd ?? cd) + 0.15) {
          s._fInv = null;
          s._fAlvo = null;
        } else {
          const dx = e.x - P.x,
            dy = e.y - P.y,
            d = Math.hypot(dx, dy);
          at = Math.atan2(dy, dx);
          rt = Math.min(COLEIRA, d - (e.r || 5) - c.hx * 0.5);
          k = 10;
          giro = 7;
          vMax = VEL_INVESTIDA;
        }
      } else if (w > 0.5 && cd < 0.3) {
        const e = maisPerto(s, P, COLEIRA);
        if (e) {
          s._fInv = t;
          s._fAlvo = e;
        }
      }
    }
    s._fCd = cd;
    // jeito da espécie: ondas, sobe e desce, pausas, saltos
    let tx = P.x + Math.cos(at) * rt,
      ty = P.y + Math.sin(at) * rt;
    if (s._fInv == null) {
      const nx = -Math.sin(at),
        ny = Math.cos(at),
        mov = Math.min(1, vel / 40);
      let o = 0;
      if (jt.andar === "serpente") o = jt.onda * Math.sin(t * jt.fOnda + f) * (0.35 + 0.65 * mov);
      else if (jt.andar === "voa") {
        o = jt.onda * Math.sin(t * jt.fOnda + f);
        rt += jt.onda * 0.5 * Math.sin(t * jt.fOnda * 2 + f); // desenha um oito
      } else o = jt.onda * Math.sin(t * jt.fOnda + f);
      tx = P.x + Math.cos(at) * rt + nx * o;
      ty = P.y + Math.sin(at) * rt + ny * o + jt.bob * Math.sin(t * 2.1 + f * 1.3);
      if (jt.andar === "saltita") k *= 0.3 + 1.4 * Math.max(0, Math.sin(t * 7 + f));
      if (papel === "dano_magico" && w > 0.5 && s.atkT != null && t - s.atkT < 0.45) k *= 0.25; // quase parado enquanto conjura
    }
    let olhar = 0;
    if (EST.emRoda && w < 0.3) {
      const ph = (t + f * 3) % jt.pausa;
      if (ph < 1.2) {
        k *= 0.15;
        olhar = ph < 0.6 ? 1 : -1;
      }
    }
    s._fOlhar = olhar;
    return { x: tx, y: ty, k, giro, vMax, inv: s._fInv != null };
  });
  // 2) os alvos não se encostam (nem no herói): quem investe não é empurrado, os outros abrem espaço
  for (let it = 0; it < 3; it++) {
    for (let i = 0; i < n; i++)
      for (let q = i + 1; q < n; q++) {
        if (alvos[i].inv || alvos[q].inv) continue;
        afastar(
          alvos[i],
          alvos[q],
          { hx: corpos[i].hx + 1, hy: corpos[i].hy + 1 },
          { hx: corpos[q].hx + 1, hy: corpos[q].hy + 1 },
          1,
          i + q
        );
      }
    alvos.forEach((a, i) => foraDoHeroi(a, P, corpos[i], i * 2.1));
  }
  // 3) anda em volta do herói: ângulo e distância, nunca por dentro do corpo dele
  eq.forEach((s, i) => {
    const jt = jeitoDe(s),
      c = corpos[i],
      al = alvos[i];
    const rx = s.x! - P.x,
      ry = s.y! - P.y;
    let r = Math.hypot(rx, ry),
      a = r > 0.5 ? Math.atan2(ry, rx) : Math.atan2(al.y - P.y, al.x - P.x);
    const tdx = al.x - P.x,
      tdy = al.y - P.y,
      aT = Math.atan2(tdy, tdx),
      rT = Math.max(rMinDir(aT, c), Math.hypot(tdx, tdy));
    let da = angulo(aT - a);
    if (s._fVolta) {
      if (Math.abs(da) < 0.9) s._fVolta = 0;
      else if (Math.sign(da) !== s._fVolta) da += s._fVolta * TAU;
    } else if (Math.abs(da) > 2.5) {
      s._fVolta = jt.lado; // virada brusca: contorna pelo seu lado
      if (Math.sign(da) !== jt.lado) da += jt.lado * TAU;
    }
    const kk = Math.min(1, al.k * dt),
      lim = al.giro * dt;
    a += Math.max(-lim, Math.min(lim, da * kk));
    r += (rT - r) * kk;
    r = Math.max(r, rMinDir(a, c));
    // teto da velocidade total (ângulo e distância juntos, px/s): nem a investida "teleporta"
    let nx = Math.cos(a) * r - rx,
      ny = Math.sin(a) * r - ry;
    const passo = Math.hypot(nx, ny),
      teto = al.vMax * dt;
    if (passo > teto) {
      nx *= teto / passo;
      ny *= teto / passo;
    }
    s.x = P.x + rx + nx;
    s.y = P.y + ry + ny;
  });
  // 4) separação entre os corpos de verdade, para fora dos chefes e do herói (duas voltas: uma correção não desfaz a outra)
  const ks = 0.9; // quase toda a sobreposição sai no mesmo quadro: os alvos já vêm afastados, então não treme
  for (let it = 0; it < 3; it++) {
    for (let i = 0; i < n; i++)
      for (let q = i + 1; q < n; q++) afastar(eq[i] as Ponto, eq[q] as Ponto, corpos[i], corpos[q], ks, i + q * 2.4);
    for (const e of J.inimigos) {
      if (!(e.chefe || e.mini) || e.hp <= 0 || e.oculto) continue;
      eq.forEach((s, i) => {
        const minD = e.r + corpos[i].hx * 0.6,
          dx = s.x! - e.x,
          dy = s.y! - e.y,
          d = Math.hypot(dx, dy);
        if (d >= minD || d < 0.01) return;
        const o = (minD - d) * ks;
        s.x! += (dx / d) * o;
        s.y! += (dy / d) * o;
      });
    }
    eq.forEach((s, i) => foraDoHeroi(s as Ponto, P, corpos[i], i * 2.1));
  }
  // 5) velocidade (a grama e os objetos soltos sentem o monstro passar: 07_cenario lê s.vx e s.vy) e para onde o sprite olha
  eq.forEach((s, i) => {
    const kv = Math.min(1, dt * 4),
      cap = (v: number) => Math.max(-VEL_INVESTIDA, Math.min(VEL_INVESTIDA, v)); // salto do assassino não vira chute no cenário
    s._fVx = (s._fVx || 0) + (cap(dt > 0 ? (s.x! - antes[i][0]) / dt : 0) - (s._fVx || 0)) * kv;
    s._fVy = (s._fVy || 0) + (cap(dt > 0 ? (s.y! - antes[i][1]) / dt : 0) - (s._fVy || 0)) * kv;
    s.vx = s._fVx;
    s.vy = s._fVy;
    if (!SIM.ativo) virarSelo(s, Math.abs(s._fVx) > 10);
  });
}
/** a única fonte do lado para onde o sprite do monstro olha (também chamada pelo quadro de animação, 05_arte): a pausa
 * "olhando em volta" manda; golpe recente ou parado, olha para o inimigo mais perto (até 160 px); andando, para onde anda. */
export function virarSelo(s: Selo, andando: boolean) {
  if (s._fOlhar) {
    s.esq = s._fOlhar > 0 === jeitoDe(s).lado > 0;
    return;
  }
  const atacando = s.atkT != null && J.t >= s.atkT && J.t - s.atkT < 0.45;
  if (atacando || !andando) {
    const alvo = maisProximo(s, 160);
    if (alvo) {
      s.esq = alvo.x < s.x!;
      return;
    }
  }
  const vx = s._fVx ?? s._vx ?? 0;
  if (vx < -10) s.esq = true;
  else if (vx > 10) s.esq = false;
}
function maisPerto(s: Selo, P: Ponto, coleira: number): Inimigo | null {
  let best: Inimigo | null = null,
    bd = 1e9;
  for (const e of J.inimigos) {
    if (e.hp <= 0 || e.oculto || e.surgindo > 0 || e.noAr) continue;
    if ((e.x - P.x) ** 2 + (e.y - P.y) ** 2 > coleira * coleira) continue;
    const d = (e.x - s.x!) ** 2 + (e.y - s.y!) ** 2;
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}
/** lado do flanco (1 ou -1) com menos inimigos por perto; empate fica no lado atual */
function ladoLivre(P: Ponto, th: number, r: number, atual: number) {
  let c1 = 0,
    c2 = 0;
  const x1 = P.x + Math.cos(th + 1.15) * r,
    y1 = P.y + Math.sin(th + 1.15) * r,
    x2 = P.x + Math.cos(th - 1.15) * r,
    y2 = P.y + Math.sin(th - 1.15) * r;
  for (const e of J.inimigos) {
    if (e.hp <= 0) continue;
    if ((e.x - x1) ** 2 + (e.y - y1) ** 2 < 900) c1++;
    if ((e.x - x2) ** 2 + (e.y - y2) ** 2 < 900) c2++;
  }
  return c1 < c2 ? 1 : c2 < c1 ? -1 : atual;
}
/** empurra os inimigos comuns para fora do corpo do herói e dos monstros (depois de eles andarem). */
export function empurrarCorpos(dt: number, P: Ponto) {
  const eq = R.selos.filter(s => s.mon && s.x != null),
    raios = eq.map(s => raioCorpo(s) * 0.75),
    kh = Math.min(1, dt * 12),
    ks = Math.min(1, dt * 8);
  let i = 0;
  for (const e of J.inimigos) {
    i++;
    if (e.hp <= 0 || e.chefe || e.mini || e.oculto || e.noAr || e.pulo || e.estatua || e.surgindo > 0 || e.congela > 0) continue;
    let dx = e.x - P.x,
      dy = e.y - P.y,
      d = Math.hypot(dx, dy),
      minD = e.r + CONTATO_HEROI;
    if (d < minD) {
      if (d < 0.01) {
        dx = Math.cos(i * 2.4);
        dy = Math.sin(i * 2.4);
        d = 1;
      }
      const o = (minD - d) * kh;
      e.x += (dx / d) * o;
      e.y += (dy / d) * o;
    }
    for (let q = 0; q < eq.length; q++) {
      const s = eq[q];
      dx = e.x - s.x!;
      dy = e.y - s.y!;
      d = Math.hypot(dx, dy);
      minD = e.r + raios[q];
      if (d >= minD || d < 0.01) continue;
      const o = (minD - d) * ks;
      e.x += (dx / d) * o;
      e.y += (dy / d) * o;
    }
  }
}
