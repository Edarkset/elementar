// Elementar · criaturas: inimigos comuns e mini-chefes (corpo, passo, golpe, derrota e desenho)
import "./08l_cenario_vivo.js"; // ordem de carga: o módulo anterior primeiro (docs/ARQUITETURA.md)
import {
  agendar,
  ativos,
  baseHi,
  branco,
  COR,
  ctx,
  defFonte,
  dist2,
  elementoDe,
  escolha,
  FONTE,
  FONTE_TEXTO,
  J,
  lg,
  linhagemDe,
  Q,
  R,
  REAC,
  relogioDesenho,
  rnd,
  S,
  SIM,
  spriteLinha,
  tom,
  UNIV,
  VH,
  VW
} from "./01_nucleo.js";
import {
  anel,
  danoSimples,
  DIF,
  dificuldade,
  morrer,
  particulas,
  efeitosReduzidos,
  raio,
  sombraContato,
  sombraContatoLote,
  spawnInimigo,
  texto,
  tremor
} from "./02_combate.js";
import { aplicarElementoNoSolo, CEL, frio, mudarSolo, soloEm } from "./04_ambiente.js";
import { fatiarFolha, quadroAnim } from "./05_arte.js";
import { QUAL } from "./06_loop.js";
import { brasa, fumaca, particulaAr, rajada } from "./07_cenario.js";
import { silhueta, silhuetaMundo } from "./07b_cenario_desenho.js";
import { celulaArte, desenharSprite, folhaArte, folhaU, versaoHi } from "./07c_cenario_arte.js";
import { contornoLeitura } from "./08_horda.js";
import { evento } from "./08e_conquistas.js";
import { rimLuz, silhuetaSuave, sombraProjetada, sombraProjetadaLote, sombraProjetadaPrep } from "./08g_luz.js";
import { bala, criarProp, feriJogador, perigo } from "./09b_chefes.js";
// ================================================================ criaturas: inimigos comuns, mini-chefes e chefes
// Cada inimigo vem de dados/fonte_combate.py: corpo, jeito de andar, golpe, derrota, mania e detalhes.
// Os sprites são pintados pixel a pixel por tipo de corpo, com quadros de caminhada, ataque, dor e piscada.
// Quando a folha de arte do universo for importada, ela substitui o sprite pintado (mesma ordem de quadros).

export const cacheCri = new Map();
export function spriteCriatura(def, tam: number, cor: string, q: number, pose: string, semente: number) {
  const det = def.detalhes || [],
    k = def.nome + "|" + tam + "|" + cor + "|" + q + "|" + pose + "|" + (semente || 0);
  if (cacheCri.has(k)) return cacheCri.get(k);
  if (cacheCri.size > 1400) cacheCri.clear();
  const W = tam + 4,
    H = tam + 4,
    buf = new Array(W * H).fill(null),
    s = tam,
    ox = 2,
    oy = 2,
    tem = (d: string) => det.includes(d),
    u = Math.max(1, s / 16);
  const px = (x: number, y: number, c: string) => {
    x = Math.round(x) + ox;
    y = Math.round(y) + oy;
    if (x >= 0 && y >= 0 && x < W && y < H && c) buf[y * W + x] = c;
  };
  const osso = tem("ossos"),
    band = tem("bandagens");
  const base = osso ? "#e2dac6" : band ? "#d8ccaa" : cor,
    esc = tom(base, 0.62),
    cont = "#140f1c";
  const sombreado = (dx: number, dy: number, c: string) => (dx + dy < -0.45 ? tom(c, 1.28) : dx + dy > 0.5 ? tom(c, 0.66) : c);
  const elipse = (cx: number, cy: number, rx: number, ry: number, c: string, plano?: boolean) => {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / Math.max(0.5, rx),
          dy = (y - cy) / Math.max(0.5, ry);
        if (dx * dx + dy * dy <= 1.05) px(x, y, plano ? c : sombreado(dx, dy, c));
      }
  };
  const ret = (x: number, y: number, w: number, h: number, c: string) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, c);
  };
  const linha = (x0: number, y0: number, x1: number, y1: number, c: string, g?: number) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        x = x0 + (x1 - x0) * t,
        y = y0 + (y1 - y0) * t;
      px(x, y, c);
      if (g > 1) px(x, y + 1, c);
    }
  };
  const fi = (q * Math.PI) / 2,
    sw = Math.sin(fi),
    sw2 = Math.cos(fi),
    atk = pose === "atk",
    dor = pose === "dor",
    pisc = pose === "pisca",
    man = pose === "mania";
  // pontos de referência para os detalhes: cabeça (hx,hy,hr) e corpo (bx,by,br)
  let hx = s * 0.5,
    hy = s * 0.3,
    hr = s * 0.16,
    bx = s * 0.5,
    by = s * 0.58,
    br = s * 0.22,
    boca: number[] | null = null,
    olhos = [];
  const dd = dor ? 1 : 0;
  switch (def.corpo) {
    case "humanoide": {
      const hip = s * 0.7 + dd,
        umPe = tem("um_pe");
      if (!tem("cauda") || !tem("flutua")) {
        if (umPe) {
          linha(s * 0.5, hip, s * 0.5 + sw * u, s - 1, esc, u);
          px(s * 0.5 + sw * u + 1, s - 1, esc);
        } else if (def.andar !== "flutua") {
          linha(s * 0.43, hip, s * 0.4 + sw * 1.6 * u, s - 1, esc, 1);
          linha(s * 0.57, hip, s * 0.6 - sw * 1.6 * u, s - 1, esc, 1);
          if (u > 1.2) {
            linha(s * 0.43 + 1, hip, s * 0.4 + sw * 1.6 * u + 1, s - 1, esc);
            linha(s * 0.57 - 1, hip, s * 0.6 - sw * 1.6 * u - 1, s - 1, esc);
          }
        } else {
          for (let i = 0; i < 4; i++)
            linha(s * 0.38 + i * s * 0.08, hip, s * 0.36 + i * s * 0.09 + Math.sin(fi + i) * u, s - 1 - (i % 2), tom(base, 0.8));
        }
      }
      elipse(s * 0.5, s * 0.54 + dd, s * 0.19, s * 0.19, base);
      bx = s * 0.5;
      by = s * 0.54 + dd;
      br = s * 0.19;
      if (!tem("sem_cabeca")) {
        hx = s * 0.52 + (atk ? u : 0);
        hy = s * 0.29 + dd;
        hr = s * 0.165;
        elipse(hx, hy, hr, hr * 0.95, osso || band ? base : tom(base, 1.12));
      } else {
        hx = s * 0.52;
        hy = s * 0.36;
        hr = s * 0.08;
        ret(s * 0.42, s * 0.34, s * 0.2, 2, "#3a2a2a");
      }
      // braços balançando ao contrário das pernas; no ataque, o braço da frente vai à frente
      linha(s * 0.32, s * 0.47 + dd, s * 0.28 - sw * u, s * 0.68 + dd, tom(base, 0.85), 1);
      if (atk) linha(s * 0.66, s * 0.46 + dd, s * 0.86, s * 0.38 + dd, tom(base, 0.95), 1);
      else if (man) linha(s * 0.66, s * 0.46, s * 0.78, s * 0.24, tom(base, 0.95), 1);
      else linha(s * 0.68, s * 0.47 + dd, s * 0.72 + sw * u, s * 0.68 + dd, tom(base, 0.95), 1);
      olhos = [
        [hx + hr * 0.15, hy],
        [hx + hr * 0.65, hy]
      ];
      boca = [hx + hr * 0.45, hy + hr * 0.55];
      break;
    }
    case "golem": {
      const hip = s * 0.74 + dd;
      ret(s * 0.3, hip, s * 0.14, s - hip, esc);
      ret(s * 0.56, hip, s * 0.14, s - hip, esc);
      ret(s * 0.3 + sw * u, s - 2, s * 0.16, 2, tom(esc, 0.8));
      ret(s * 0.56 - sw * u, s - 2, s * 0.16, 2, tom(esc, 0.8));
      for (let y = Math.round(s * 0.34) + dd; y < hip; y++)
        for (let x = Math.round(s * 0.2); x < s * 0.8; x++) {
          const dx = (x - s * 0.5) / (s * 0.3),
            dy = (y - s * 0.55) / (s * 0.22);
          px(x, y, sombreado(dx, dy, base));
        }
      bx = s * 0.5;
      by = s * 0.55;
      br = s * 0.28;
      const ay = atk ? -u * 2 : 0;
      ret(s * 0.1, s * 0.38 + dd + ay, s * 0.12, s * 0.34, tom(base, 0.8));
      ret(s * 0.78, s * 0.38 + dd + (atk ? -u * 3 : 0), s * 0.12, s * 0.34, tom(base, 0.9));
      hx = s * 0.52;
      hy = s * 0.26 + dd;
      hr = s * 0.13;
      elipse(hx, hy, hr * 1.1, hr, tom(base, 1.08));
      olhos = [
        [hx - hr * 0.2, hy],
        [hx + hr * 0.5, hy]
      ];
      boca = [hx + hr * 0.2, hy + hr * 0.6];
      break;
    }
    case "quadrupede": {
      const y0 = s * 0.66 + dd;
      const pernas = [
        [s * 0.26, 0],
        [s * 0.38, Math.PI],
        [s * 0.6, Math.PI],
        [s * 0.72, 0]
      ];
      for (const [x, f] of pernas) {
        const o = Math.sin(fi + f) * 1.4 * u;
        linha(x, y0, x + o, s - 1, x < s * 0.5 ? esc : tom(base, 0.75), u > 1.2 ? 2 : 1);
      }
      elipse(s * 0.48, s * 0.58 + dd, s * 0.3, s * 0.16, base);
      bx = s * 0.48;
      by = s * 0.58;
      br = s * 0.2;
      hx = s * 0.78 + (atk ? u * 1.5 : 0);
      hy = s * 0.44 + dd + (atk ? u : 0);
      hr = s * 0.13;
      elipse(hx, hy, hr, hr * 0.9, tom(base, 1.08));
      elipse(hx + hr * 0.9, hy + hr * 0.35, hr * 0.55, hr * 0.4, tom(base, 1.0));
      if (!tem("cauda")) linha(s * 0.18, s * 0.54, s * 0.08, s * 0.42 + sw2 * u, esc);
      olhos = [[hx + hr * 0.3, hy - hr * 0.2]];
      boca = [hx + hr * 1.3, hy + hr * 0.6];
      break;
    }
    case "bipede": {
      const y0 = s * 0.68 + dd;
      linha(s * 0.42, y0, s * 0.38 + sw * 2 * u, s - 1, esc, 2);
      linha(s * 0.54, y0, s * 0.58 - sw * 2 * u, s - 1, tom(base, 0.8), 2);
      for (let i = 0; i < 8; i++)
        elipse(
          s * 0.32 - i * s * 0.035,
          s * 0.58 + i * s * 0.025 + sw2 * i * 0.15,
          s * 0.08 - i * s * 0.008,
          s * 0.06 - i * s * 0.006,
          tom(base, 0.92),
          true
        );
      elipse(s * 0.5, s * 0.55 + dd, s * 0.2, s * 0.17, base);
      bx = s * 0.5;
      by = s * 0.55;
      br = s * 0.18;
      hx = s * 0.72 + (atk ? u : 0);
      hy = s * 0.32 + dd;
      hr = s * 0.13;
      elipse(hx, hy, hr * 1.2, hr, tom(base, 1.1));
      linha(hx - hr * 0.4, hy + hr * 0.9, hx + hr * 1.2, hy + hr * (atk ? 1.6 : 0.9), esc);
      linha(s * 0.66, s * 0.5, s * 0.74, s * 0.58, esc);
      olhos = [[hx + hr * 0.4, hy - hr * 0.3]];
      boca = [hx + hr * 1.1, hy + hr * 0.9];
      break;
    }
    case "inseto": {
      const y0 = s * 0.72 + dd;
      for (let i = 0; i < 3; i++) {
        const x = s * 0.32 + i * s * 0.16,
          o = Math.sin(fi + i * Math.PI) * u;
        linha(x, y0, x - u * 2 + o, s - 1, esc);
        linha(x + 1, y0, x + u * 2 + o, s - 1, esc);
      }
      elipse(s * 0.46, s * 0.64 + dd, s * 0.3, s * 0.16, base);
      for (let x = Math.round(s * 0.22); x < s * 0.7; x += Math.max(2, Math.round(u * 2)))
        for (let y = Math.round(s * 0.52); y < s * 0.76; y++)
          if (buf[(Math.round(y + dd) + oy) * W + x + ox]) px(x, y + dd, tom(base, 0.8));
      bx = s * 0.46;
      by = s * 0.64;
      br = s * 0.2;
      hx = s * 0.78;
      hy = s * 0.62 + dd;
      hr = s * 0.1;
      elipse(hx, hy, hr, hr * 0.9, tom(base, 0.9));
      olhos = [[hx + hr * 0.3, hy - hr * 0.3]];
      boca = [hx + hr, hy + hr * 0.3];
      break;
    }
    case "serpente": {
      const n = 9;
      for (let i = n; i >= 0; i--) {
        const t = i / n,
          x = s * 0.08 + t * s * 0.66,
          y = s * 0.74 + Math.sin(t * 5.5 + fi) * s * 0.07 + dd,
          rr = s * (0.06 + 0.07 * t);
        elipse(x, y, rr, rr * 0.85, i % 2 ? base : tom(base, 0.9));
      }
      hx = s * 0.8 + (atk ? u * 2 : 0);
      hy = s * 0.56 + dd - (atk ? u * 2 : 0);
      hr = s * 0.13;
      elipse(hx, hy, hr * 1.15, hr, tom(base, 1.1));
      bx = s * 0.45;
      by = s * 0.72;
      br = s * 0.18;
      if (q % 2 === 0 || atk) {
        px(hx + hr * 1.2, hy + hr * 0.3, "#e04848");
        px(hx + hr * 1.2 + 1, hy + hr * 0.1, "#e04848");
      }
      olhos = [[hx + hr * 0.35, hy - hr * 0.35]];
      boca = [hx + hr, hy + hr * 0.4];
      break;
    }
    case "ave": {
      const voando = def.andar === "voa",
        asa = voando ? (q % 2 === 0 ? -1 : 1) : 0;
      if (!voando) {
        linha(s * 0.45, s * 0.7, s * 0.42 + sw * u, s - 1, "#c8a040");
        linha(s * 0.55, s * 0.7, s * 0.58 - sw * u, s - 1, "#c8a040");
      }
      elipse(s * 0.48, s * 0.54 + dd, s * 0.22, s * 0.16, base);
      bx = s * 0.48;
      by = s * 0.54;
      br = s * 0.18;
      for (let i = 0; i < 4; i++) linha(s * 0.28, s * 0.55, s * 0.08, s * 0.5 + i * s * 0.04, tom(base, 0.8));
      const wy = asa < 0 ? -s * 0.3 : s * 0.06;
      for (let i = 0; i < 5; i++)
        linha(
          s * 0.4,
          s * 0.5,
          s * 0.18 + i * s * 0.06,
          s * 0.5 + wy + Math.abs(i - 2) * u * 0.8,
          i % 2 ? tom(base, 0.78) : tom(base, 0.92)
        );
      hx = s * 0.7 + (atk ? u * 1.5 : 0);
      hy = s * 0.36 + dd;
      hr = s * 0.12;
      elipse(hx, hy, hr, hr, tom(base, 1.12));
      linha(hx + hr * 0.8, hy, hx + hr * 1.9, hy + hr * (atk ? 0.8 : 0.3), "#e0a838");
      olhos = [[hx + hr * 0.3, hy - hr * 0.2]];
      boca = [hx + hr * 1.4, hy + hr * 0.3];
      break;
    }
    case "espectro": {
      elipse(s * 0.5, s * 0.4 + dd, s * 0.22, s * 0.22, base);
      bx = s * 0.5;
      by = s * 0.5;
      br = s * 0.2;
      for (let y = Math.round(s * 0.5); y < s - 1; y++) {
        const t = (y - s * 0.5) / (s * 0.5),
          w = s * 0.22 * (1 - t * 0.55);
        for (let x = Math.round(s * 0.5 - w); x <= s * 0.5 + w; x++) {
          const onda = Math.sin(x * 0.9 + fi * 2) * 1.4;
          if (y > s * 0.9 + onda) continue;
          px(x + Math.sin(t * 3 + fi) * u, y, sombreado((x - s * 0.5) / (w + 1), t, base));
        }
      }
      linha(s * 0.3, s * 0.48, s * 0.16 - sw * u, s * 0.64, tom(base, 0.85));
      linha(s * 0.7, s * 0.48, s * (atk ? 0.92 : 0.84) + sw * u, s * (atk ? 0.4 : 0.64), tom(base, 0.95));
      hx = s * 0.5;
      hy = s * 0.38 + dd;
      hr = s * 0.2;
      olhos = [
        [hx - hr * 0.15, hy],
        [hx + hr * 0.5, hy]
      ];
      boca = [hx + hr * 0.2, hy + hr * 0.55];
      break;
    }
    case "bolha": {
      const sq = (q % 2 === 0 ? 0.12 : -0.06) + (dor ? 0.2 : 0);
      elipse(s * 0.5, s * 0.62 + sq * s * 0.3, s * 0.32 * (1 + sq), s * 0.28 * (1 - sq), base);
      px(s * 0.36, s * 0.48, "#ffffff");
      px(s * 0.38, s * 0.46, tom(base, 1.6));
      bx = s * 0.5;
      by = s * 0.62;
      br = s * 0.3;
      hx = s * 0.52;
      hy = s * 0.56;
      hr = s * 0.2;
      olhos = [
        [hx - hr * 0.3, hy],
        [hx + hr * 0.5, hy]
      ];
      boca = [hx + hr * 0.1, hy + hr * 0.6];
      break;
    }
    case "aquatico": {
      const cauda = Math.sin(fi) * u * 1.5;
      elipse(s * 0.5, s * 0.6 + dd, s * 0.32, s * 0.17, base);
      for (let i = 0; i < 4; i++) linha(s * 0.2, s * 0.6, s * 0.04, s * 0.48 + i * s * 0.08 + cauda, tom(base, 0.8));
      for (let x = Math.round(s * 0.3); x < s * 0.75; x++) px(x, s * 0.68 + dd, tom(base, 1.25));
      bx = s * 0.5;
      by = s * 0.6;
      br = s * 0.2;
      hx = s * 0.72;
      hy = s * 0.56 + dd;
      hr = s * 0.12;
      olhos = [[hx + hr * 0.3, hy - hr * 0.3]];
      boca = [hx + hr * 1.3, hy + hr * 0.5];
      break;
    }
    case "planta": {
      if (tem("cogumelo")) {
        const sq = q % 2 ? 0.08 : 0;
        ret(s * 0.42, s * 0.5, s * 0.16, s * 0.5, "#e8e0d0");
        ret(s * 0.42, s * 0.5, u, s * 0.5, "#ffffff");
        for (let y = Math.round(s * 0.16); y < s * 0.52; y++) {
          const t = (y - s * 0.16) / (s * 0.36),
            w = s * (0.18 + 0.24 * Math.sqrt(t)) * (1 + sq);
          for (let x = Math.round(s * 0.5 - w); x <= s * 0.5 + w; x++) px(x, y, sombreado((x - s * 0.5) / w, t - 0.5, base));
        }
        for (const [a, b] of [
          [0.36, 0.3],
          [0.6, 0.26],
          [0.5, 0.4],
          [0.7, 0.42]
        ] as [number, number][])
          px(s * a, s * b, "#f4f0e8");
        hx = s * 0.5;
        hy = s * 0.64;
        hr = s * 0.1;
        bx = s * 0.5;
        by = s * 0.6;
        br = s * 0.14;
        olhos = [
          [hx - hr * 0.6, hy],
          [hx + hr * 0.5, hy]
        ];
        boca = [hx, hy + hr * 0.9];
        break;
      }
      ret(s * 0.4, s * 0.4, s * 0.2, s * 0.6, "#5a3a20");
      for (let i = 0; i < 5; i++)
        linha(s * 0.5, s * 0.42, s * 0.12 + i * s * 0.19, s * 0.24 + (i % 2) * s * 0.08 + sw * u * (i % 2 ? 1 : -1), "#4a2a14");
      elipse(s * 0.5, s * 0.3, s * 0.3, s * 0.2, "#3f7a34");
      for (let i = 0; i < 8; i++) px(s * 0.25 + (((i * 37) % 10) / 10) * s * 0.5, s * 0.18 + (((i * 53) % 10) / 10) * s * 0.24, "#7ac050");
      linha(s * 0.4, s * (1 - 0.02), s * 0.36 + sw * u, s - 1, "#4a2a14");
      hx = s * 0.5;
      hy = s * 0.52;
      hr = s * 0.1;
      bx = s * 0.5;
      by = s * 0.6;
      br = s * 0.16;
      olhos = [
        [hx - hr * 0.6, hy],
        [hx + hr * 0.6, hy]
      ];
      boca = [hx, hy + hr];
      break;
    }
    case "objeto":
    default: {
      if (tem("guarda_chuva")) {
        linha(s * 0.5, s * 0.45, s * 0.5 + sw * u, s - 1, "#8a5a30", 1);
        px(s * 0.5 + sw * u + 1, s - 1, "#8a5a30");
        for (let y = Math.round(s * 0.12); y < s * 0.46; y++) {
          const t = (y - s * 0.12) / (s * 0.34),
            w = s * 0.42 * Math.sqrt(t);
          for (let x = Math.round(s * 0.5 - w); x <= s * 0.5 + w; x++)
            px(x, y + (dor ? 1 : 0), (Math.floor((x - s * 0.5) / (s * 0.12)) + 10) % 2 ? base : tom(base, 0.78));
        }
        hx = s * 0.5;
        hy = s * 0.32;
        hr = s * 0.12;
        olhos = [[hx, hy]];
        boca = [hx, hy + hr * 1.1];
        bx = s * 0.5;
        by = s * 0.3;
        br = s * 0.3;
        break;
      }
      if (tem("lanterna")) {
        for (let y = Math.round(s * 0.2); y < s * 0.82; y++) {
          const t = (y - s * 0.51) / (s * 0.31),
            w = s * 0.26 * Math.sqrt(Math.max(0, 1 - t * t));
          for (let x = Math.round(s * 0.5 - w); x <= s * 0.5 + w; x++)
            px(x, y, y % 3 === 0 ? tom(base, 0.72) : sombreado((x - s * 0.5) / (w + 1), t, base));
        }
        ret(s * 0.38, s * 0.16, s * 0.24, 2, "#2a2024");
        ret(s * 0.38, s * 0.82, s * 0.24, 2, "#2a2024");
        hx = s * 0.5;
        hy = s * 0.44;
        hr = s * 0.14;
        olhos = [[hx, hy]];
        boca = [hx, hy + hr * 1.4];
        bx = s * 0.5;
        by = s * 0.5;
        br = s * 0.24;
        break;
      }
      if (tem("bobina")) {
        ret(s * 0.3, s * 0.82, s * 0.4, s * 0.18, "#3a3640");
        for (let y = Math.round(s * 0.32); y < s * 0.82; y++) ret(s * 0.38, y, s * 0.24, 1, y % 2 ? "#c87a3a" : "#e09a5a");
        elipse(s * 0.5, s * 0.22, s * 0.17, s * 0.14, "#c8d0d8");
        if (atk || q % 2) px(s * 0.5 + u * 2, s * 0.1, "#fff3a0");
        hx = s * 0.5;
        hy = s * 0.22;
        hr = s * 0.14;
        olhos = [
          [hx - hr * 0.4, hy],
          [hx + hr * 0.4, hy]
        ];
        bx = s * 0.5;
        by = s * 0.55;
        br = s * 0.18;
        break;
      }
      if (tem("jarro")) {
        for (let y = Math.round(s * 0.2); y < s * 0.95; y++)
          for (let x = Math.round(s * 0.24); x < s * 0.76; x++)
            px(x, y, x === Math.round(s * 0.24) || x === Math.round(s * 0.76) - 1 ? "#9fd0ea" : "rgba(150,210,240,.35)");
        elipse(s * 0.5, s * 0.55 + (q % 2), s * 0.18, s * 0.14, "#e8a0b0");
        for (let i = 0; i < 4; i++) px(s * 0.42 + i * s * 0.05, s * 0.55 + (i % 2), "#c86a80");
        ret(s * 0.22, s * 0.14, s * 0.56, s * 0.08, "#8a8a90");
        hx = s * 0.5;
        hy = s * 0.5;
        hr = s * 0.14;
        olhos = [
          [hx - hr * 0.4, hy],
          [hx + hr * 0.6, hy]
        ];
        bx = s * 0.5;
        by = s * 0.55;
        br = s * 0.2;
        break;
      }
      if (tem("nau")) {
        const b = q % 2;
        for (let y = Math.round(s * 0.56); y < s * 0.82; y++) {
          const t = (y - s * 0.56) / (s * 0.26),
            w = s * 0.46 * (1 - t * 0.5);
          for (let x = Math.round(s * 0.5 - w); x <= s * 0.5 + w; x++) px(x, y + b, y % 3 === 0 ? tom(base, 0.7) : base);
        }
        linha(s * 0.48, s * 0.1, s * 0.48, s * 0.58, "#3a2a20");
        for (let y = Math.round(s * 0.16); y < s * 0.5; y++)
          ret(s * 0.3, y, s * 0.36, 1, y % 4 === 0 ? "rgba(220,230,220,.5)" : "rgba(200,220,210,.75)");
        for (let i = 0; i < 3; i++) px(s * 0.3 + i * s * 0.2, s * 0.66 + b, "#1a1416");
        hx = s * 0.5;
        hy = s * 0.3;
        hr = s * 0.2;
        bx = s * 0.5;
        by = s * 0.66;
        br = s * 0.4;
        break;
      }
      if (tem("casa")) {
        if (tem("pes_galinha")) {
          linha(s * 0.38, s * 0.7, s * 0.34 + sw * 2 * u, s - 1, "#e0b040", 1);
          linha(s * 0.62, s * 0.7, s * 0.66 - sw * 2 * u, s - 1, "#e0b040", 1);
        }
        ret(s * 0.22, s * 0.38, s * 0.56, s * 0.34, "#8a5a30");
        for (let y = Math.round(s * 0.38); y < s * 0.72; y += 2) ret(s * 0.22, y, s * 0.56, 1, "#6a4020");
        for (let y = 0; y < s * 0.2; y++) ret(s * 0.5 - y * 1.6, s * 0.18 + y, y * 3.2, 1, y % 2 ? "#4a6a3a" : "#3a5a2a");
        hx = s * 0.5;
        hy = s * 0.5;
        hr = s * 0.1;
        olhos = [
          [s * 0.36, s * 0.5],
          [s * 0.62, s * 0.5]
        ];
        boca = [s * 0.5, s * 0.64];
        bx = s * 0.5;
        by = s * 0.55;
        br = s * 0.28;
        break;
      }
      if (tem("sarcofago")) {
        const hop = 0;
        for (let y = Math.round(s * 0.08); y < s; y++) {
          const t = (y - s * 0.08) / (s * 0.92),
            w = s * (t < 0.2 ? 0.14 + t * 0.6 : 0.26 - 0.06 * t);
          for (let x = Math.round(s * 0.5 - w); x <= s * 0.5 + w; x++)
            px(x, y + hop, y % 5 === 0 ? "#2a5a8a" : sombreado((x - s * 0.5) / w, 0, "#d6ab4f"));
        }
        elipse(s * 0.5, s * 0.2, s * 0.11, s * 0.1, "#e8c070");
        hx = s * 0.5;
        hy = s * 0.2;
        hr = s * 0.1;
        olhos = [
          [hx - hr * 0.4, hy],
          [hx + hr * 0.5, hy]
        ];
        boca = [hx, hy + hr * 0.7];
        bx = s * 0.5;
        by = s * 0.55;
        br = s * 0.24;
        break;
      }
      ret(s * 0.24, s * 0.36, s * 0.52, s * 0.6, base);
      hx = s * 0.5;
      hy = s * 0.5;
      hr = s * 0.12;
      olhos = [
        [hx - hr, hy],
        [hx + hr, hy]
      ];
      boca = [hx, hy + hr];
      bx = s * 0.5;
      by = s * 0.6;
      br = s * 0.26;
    }
  }
  // ---------------------------------------------------------------- detalhes
  const ouro = "#e0b040",
    metal = "#a8a8b8",
    bronze = "#b07a3a";
  for (const d of det) {
    switch (d) {
      case "bandagens":
        for (let y = Math.round(s * 0.2); y < s * 0.9; y += 2)
          for (let x = 0; x < s; x++) {
            const i = (Math.round(y) + oy) * W + x + ox;
            if (buf[i] && buf[i] !== cont) buf[i] = tom(base, 0.82);
          }
        linha(bx - br, by, bx - br - s * 0.18, by + Math.sin(fi) * s * 0.1 + s * 0.06, "#e8dcc0");
        break;
      case "elmo":
        for (let x = Math.round(hx - hr * 1.1); x <= hx + hr * 1.1; x++)
          for (let y = Math.round(hy - hr * 1.05); y <= hy - hr * 0.1; y++) {
            const dx = (x - hx) / (hr * 1.1),
              dy = (y - hy) / hr;
            if (dx * dx + dy * dy <= 1.1) px(x, y, sombreado(dx, dy, bronze));
          }
        linha(hx - hr * 0.4, hy - hr * 1.4, hx + hr * 0.3, hy - hr * 1.6, "#c8473b");
        break;
      case "lanca":
        linha(s * 0.82, s * 0.86, s * 0.82 + (atk ? u * 3 : 0), s * 0.06, "#7a5a30");
        px(s * 0.82 + (atk ? u * 3 : 0), s * 0.04, metal);
        px(s * 0.82 + (atk ? u * 3 : 0), s * 0.02, "#e8e8f0");
        break;
      case "escudo":
        elipse(bx - br * 0.6, by + br * 0.1, s * 0.13, s * 0.15, bronze);
        px(bx - br * 0.6, by + br * 0.1, "#f2d23a");
        break;
      case "chifres":
        linha(hx - hr * 0.5, hy - hr * 0.7, hx - hr * 0.9, hy - hr * 1.8, "#e8e0d0");
        linha(hx + hr * 0.5, hy - hr * 0.7, hx + hr * 0.8, hy - hr * 1.8, "#e8e0d0");
        break;
      case "asas":
        if (def.corpo !== "ave") {
          const up = q % 2 === 0;
          for (let i = 0; i < 4; i++) {
            linha(bx - br * 0.2, by - br * 0.4, bx - br * 1.4 - i, by - br * (up ? 1.8 : 0.4) + i * u, tom(base, 0.7));
            linha(bx + br * 0.2, by - br * 0.4, bx + br * 1.3 + i, by - br * (up ? 1.8 : 0.4) + i * u, tom(base, 0.85));
          }
        }
        break;
      case "cauda": {
        const cx0 = bx - br * 1.1;
        for (let i = 0; i < 6; i++)
          px(cx0 - i * u * 0.8, by + Math.sin(i * 0.8 + fi) * u * 1.5 - i * u * 0.4, i > 3 ? tom(base, 1.3) : tom(base, 0.85));
        break;
      }
      case "juba":
        for (let a = 0; a < 6.28; a += 0.35) {
          const x = hx + Math.cos(a) * hr * 1.25,
            y = hy + Math.sin(a) * hr * 1.2;
          if (x < hx + hr * 0.5) px(x, y, "#a8682a");
        }
        break;
      case "mascara":
        elipse(hx + hr * 0.2, hy, hr * 0.8, hr * 0.75, "#9fe0c0", true);
        olhos = olhos.map(([x, y]) => [x, y]);
        break;
      case "chapeu":
        if (det.includes("cajado")) {
          for (let i = 0; i < hr * 2.4; i++) ret(hx - hr * 1.2 + i * 0.5, hy - hr * 0.9 - i * 0.9, Math.max(1, hr * 2.4 - i), 1, "#2a1e3a");
          ret(hx - hr * 1.6, hy - hr * 0.9, hr * 3.4, 1, "#2a1e3a");
        } else if (det.includes("talisma")) {
          ret(hx - hr * 1.2, hy - hr * 1.3, hr * 2.4, hr * 0.7, "#1a1a2a");
          px(hx, hy - hr * 1.6, "#c8473b");
        } else {
          ret(hx - hr * 1.5, hy - hr * 0.8, hr * 3, 1, "#3a2a20");
          ret(hx - hr * 0.8, hy - hr * 1.6, hr * 1.6, hr * 0.8, "#3a2a20");
        }
        break;
      case "capuz":
        for (let a = Math.PI * 0.9; a < Math.PI * 2.1; a += 0.12) px(hx + Math.cos(a) * hr * 1.15, hy + Math.sin(a) * hr * 1.15, "#2a1e2e");
        linha(hx - hr, hy, bx - br * 1.2, s * 0.86, "#2a1e2e");
        break;
      case "coroa":
        for (let i = 0; i < 3; i++) {
          px(hx - hr * 0.6 + i * hr * 0.6, hy - hr * 1.2, ouro);
          px(hx - hr * 0.6 + i * hr * 0.6, hy - hr * 1.5, ouro);
        }
        ret(hx - hr * 0.8, hy - hr * 1.05, hr * 1.8, 1, ouro);
        break;
      case "olho_unico":
        olhos = [[hx + hr * 0.3, hy]];
        px(hx + hr * 0.3 - 1, hy, "#ffffff");
        px(hx + hr * 0.3 + 1, hy, "#ffffff");
        px(hx + hr * 0.3, hy - 1, "#ffffff");
        px(hx + hr * 0.3, hy + 1, "#ffffff");
        break;
      case "tentaculos":
        for (let i = 0; i < 5; i++) {
          const x0 = bx - br * 0.8 + i * br * 0.4;
          for (let j = 0; j < s * 0.3; j++)
            px(x0 + Math.sin(j * 0.5 + fi + i) * u, by + br * 0.5 + j, j > s * 0.2 ? tom(base, 1.2) : tom(base, 0.85));
        }
        break;
      case "pincas": {
        const a = atk ? u : 0;
        elipse(hx + hr * 1.6 + a, hy - hr * 0.2, hr * 0.7, hr * 0.5, tom(base, 1.1));
        px(hx + hr * 2.2 + a, hy - hr * 0.6, cont);
        break;
      }
      case "carapaca":
        for (let x = Math.round(bx - br); x < bx + br; x += 2) px(x, by - br * 0.6, tom(base, 1.4));
        break;
      case "barba":
        for (let y = 0; y < hr * 1.4; y++) ret(hx - hr * 0.4 + y * 0.1, hy + hr * 0.5 + y, Math.max(1, hr * 1.2 - y * 0.5), 1, "#d8d8e0");
        break;
      case "cajado":
        linha(s * 0.86, s * 0.96, s * 0.84, s * 0.12, "#6a4a2a");
        px(s * 0.84, s * 0.1, "#9fe0ff");
        px(s * 0.84, s * 0.08, "#ffffff");
        break;
      case "presas":
        if (boca) {
          px(boca[0], boca[1], "#ffffff");
          px(boca[0] - 2, boca[1], "#ffffff");
        }
        break;
      case "chamas":
        for (let i = 0; i < 5; i++) {
          const x = hx - hr + i * hr * 0.5,
            h = 1 + ((i + q) % 3);
          for (let j = 0; j < h; j++) px(x, hy - hr - j, j === h - 1 ? "#ffd34a" : "#e8603c");
        }
        break;
      case "gelo":
        for (let i = 0; i < 4; i++) {
          px(bx - br + i * br * 0.6, by + br, "#e8f8ff");
          px(bx - br + i * br * 0.6, by + br + 1, "#bfe6ff");
        }
        break;
      case "folhas":
        for (let i = 0; i < 5; i++) px(bx - br + (((i * 37) % 10) / 10) * br * 2, by - br + (((i * 53) % 10) / 10) * br * 1.4, "#5aa83c");
        px(hx, hy - hr, "#7ac050");
        break;
      case "crista":
        for (let i = 0; i < 3; i++)
          linha(hx - hr * 0.2 + i, hy - hr * 0.8, hx - hr * 0.6 + i * u, hy - hr * 1.8, i === 1 ? "#e04848" : "#f2d23a");
        break;
      case "orelhas": {
        const L = def.corpo === "quadrupede" ? 1.25 : 1.8;
        linha(hx - hr * 0.2, hy - hr * 0.6, hx - hr * 0.1, hy - hr * L, tom(base, 0.9));
        linha(hx + hr * 0.4, hy - hr * 0.6, hx + hr * 0.6, hy - hr * L, tom(base, 0.8));
        break;
      }
      case "manchas":
        for (let i = 0; i < 6; i++) {
          const x = bx - br + (((i * 41) % 10) / 10) * br * 2,
            y = by - br * 0.5 + (((i * 29) % 10) / 10) * br;
          if (buf[(Math.round(y) + oy) * W + Math.round(x) + ox]) px(x, y, tom(base, 0.45));
        }
        break;
      case "barbatana":
        for (let i = 0; i < 4; i++) linha(bx - i, by - br * 0.6, bx - u * 2, by - br * 0.6 - s * 0.16 + i, tom(base, 0.8));
        break;
      case "lingua":
        if (boca && (q % 2 === 0 || atk)) {
          px(boca[0], boca[1] + 1, "#e04870");
          px(boca[0], boca[1] + 2, "#e04870");
        }
        break;
      case "ferrao":
        for (let i = 0; i < 8; i++) {
          const a = Math.PI * (1 - i / 8);
          px(bx - br * 0.7 + Math.cos(a) * br * 0.9, by - br * 0.3 - Math.sin(a) * br * 1.4, i > 6 ? "#f2d23a" : tom(base, 0.85));
        }
        break;
      case "engrenagem":
        elipse(bx, by, br * 0.4, br * 0.4, metal);
        px(bx, by, cont);
        break;
      case "tapa_olho":
        if (olhos.length) {
          const [x, y] = olhos[olhos.length - 1];
          px(x, y, "#000");
          px(x + 1, y, "#000");
          linha(hx - hr, hy - hr * 0.5, hx + hr, hy - hr * 0.2, "#000");
        }
        break;
      case "gorro":
        for (let i = 0; i < hr * 2; i++) ret(hx - hr + i * 0.6, hy - hr * 0.8 - i * 0.7, Math.max(1, hr * 2 - i), 1, "#d8302a");
        break;
      case "garras":
        px(bx + br * 1.1, by + br * 0.6, "#f4f0e8");
        px(bx + br * 1.2, by + br * 0.4, "#f4f0e8");
        break;
      case "pelo":
        for (let i = 0; i < 10; i++) {
          const x = bx - br + (((i * 37) % 10) / 10) * br * 2,
            y = by - br + (((i * 71) % 10) / 10) * br * 2;
          const ii = (Math.round(y) + oy) * W + Math.round(x) + ox;
          if (buf[ii]) px(x, y, tom(base, 0.78));
        }
        break;
      case "parafusos":
        px(hx - hr * 1.1, hy + hr * 0.8, metal);
        px(hx + hr * 1.1, hy + hr * 0.8, metal);
        linha(hx - hr * 0.6, hy - hr * 0.3, hx + hr * 0.4, hy - hr * 0.5, "#3a2a2a");
        break;
      case "correntes":
        for (let i = 0; i < 7; i++) px(hx - hr + i * hr * 0.35, hy + hr * 1.1 + (i % 2), metal);
        for (let i = 0; i < 5; i++) px(bx - br * 0.5 + i, s - 2 - (i % 2), metal);
        break;
      case "cabecas": {
        const n = def.corpo === "serpente" ? (det.includes("brilho") && s > 26 ? 8 : 3) : 2;
        for (let i = 0; i < n; i++) {
          const a = -0.9 + i * (1.8 / Math.max(1, n - 1)),
            L = s * 0.28,
            x1 = def.corpo === "humanoide" ? (i ? s * 0.72 : s * 0.28) : s * 0.62 + Math.cos(a) * L,
            y1 = def.corpo === "humanoide" ? s * 0.28 : s * 0.5 + Math.sin(a) * L * 0.9;
          linha(
            def.corpo === "humanoide" ? (i ? s * 0.64 : s * 0.36) : s * 0.6,
            def.corpo === "humanoide" ? s * 0.44 : s * 0.6,
            x1,
            y1 + Math.sin(fi + i) * u,
            tom(base, 0.9),
            u > 1.5 ? 2 : 1
          );
          elipse(x1, y1 + Math.sin(fi + i) * u, s * 0.06, s * 0.05, tom(base, 1.15));
          px(x1 + 1, y1 - 1 + Math.sin(fi + i) * u, "#ffd34a");
        }
        break;
      }
      case "runas":
        for (let i = 0; i < 4; i++) px(bx - br * 0.6 + i * br * 0.4, by - br * 0.2 + (i % 2) * br * 0.4, "#7fe0ff");
        break;
      case "abobora_mao":
        elipse(s * 0.84, s * 0.5, s * 0.1, s * 0.09, "#e07a2a");
        px(s * 0.82, s * 0.5, "#ffd34a");
        px(s * 0.86, s * 0.5, "#ffd34a");
        break;
      case "talisma":
        ret(hx + hr * 0.1, hy - hr * 0.6, Math.max(1, hr * 0.5), hr * 1.4, "#f2e070");
        px(hx + hr * 0.2, hy - hr * 0.2, "#c8473b");
        break;
      case "um_pe":
      case "pes_galinha":
      case "brilho":
      case "cogumelo":
      case "guarda_chuva":
      case "lanterna":
      case "bobina":
      case "jarro":
      case "nau":
      case "casa":
      case "sarcofago":
      case "sem_cabeca":
      case "ossos":
        break;
    }
  }
  // olhos: brilhantes para quem tem "brilho"; fechados na piscada; "x" na dor
  const corOlho = det.includes("brilho") ? (def.corpo === "espectro" ? "#bff4ff" : "#ffd34a") : "#1a1418";
  for (const [x, y] of olhos) {
    if (pisc) {
      px(x, y, tom(base, 0.6));
      px(x + 1, y, tom(base, 0.6));
    } else if (dor) {
      px(x, y, "#ffffff");
      px(x + 1, y + 1, "#ffffff");
    } else {
      px(x, y, corOlho);
      if (s >= 14 && !det.includes("brilho")) px(x, y - 1, "#ffffff");
    }
  }
  if (atk && boca && def.corpo !== "objeto") px(boca[0], boca[1], "#3a0a10");
  // contorno escuro de 1 px
  const fim = buf.slice();
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (buf[y * W + x]) continue;
      if (
        (x > 0 && buf[y * W + x - 1]) ||
        (x < W - 1 && buf[y * W + x + 1]) ||
        (y > 0 && buf[(y - 1) * W + x]) ||
        (y < H - 1 && buf[(y + 1) * W + x])
      )
        fim[y * W + x] = cont;
    }
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  for (let i = 0; i < fim.length; i++) {
    if (!fim[i]) continue;
    g.fillStyle = fim[i];
    g.fillRect(i % W, Math.floor(i / W), 1, 1);
  }
  cacheCri.set(k, c);
  return c;
}

// recorte de personagem: a versão grande ganha a tinta comum de contorno (ver tingirContorno)
function tinta(c: HTMLCanvasElement | null) {
  if (c) c._tinta = true;
  return c;
}
// ---------------------------------------------------------------- arte importada (folhas 8x6 de inimigos, 6x4 de mini, 6x5 de chefe, 6x6 de Guardião)
export function arteCriatura(e, pose: string, q: number) {
  const u = UNIV[R.universo];
  if (!u) return null;
  if (e.chefe || e.mini) {
    const tam = Math.round(e.tam * 1.8),
      caminho = e.eraChefe
        ? `arte/reinos/${u.era}/guardiao_${u.era}__anim.png`
        : `arte/reinos/${u.era}/${u.id}__${e.mini ? "mini" : "chefe"}.png`;
    const img = folhaArte(caminho);
    if (!img) return null;
    const rows = e.mini ? 5 : 6;
    let row = 0,
      col = q % 4;
    if (pose === "anda") {
      row = 1;
      col = q % 6;
    } else if (pose === "atk") {
      row = 2 + Math.min(e.golpeIdx || 0, e.eraChefe ? 2 : 1);
      col = Math.min(5, Math.floor((e.tAtk || 0) * 8));
    } else if (pose === "fase") {
      row = 4;
      col = q % 6;
    } else if (pose === "morte") {
      row = rows - 1;
      col = q % 6;
    }
    // recorte inteligente (quadros alinhados pelos pés, sem tremer); o quadro tem o mesmo tamanho de antes (tam)
    const f = fatiarFolha(img, 6, rows),
      L = f.valida && f.linhas[row];
    if (L && L.qs.length) {
      const q = quadroAnim(img, row, Math.min(col, L.qs.length - 1), tam / 1.3, null, rows, 1.3);
      if (q) {
        q.base = q._pe / q.height;
        q._tinta = true;
        return q;
      }
    }
    return tinta(celulaArte(img, 6, rows, col, row, tam, tam, 0.85));
  }
  if (e.especial || e.tipo > 2 || e.clone) return null;
  const img = folhaU("inimigos");
  if (!img) return null;
  const tam = Math.round(e.tam * 1.55),
    r0 = 2 * e.tipo; // menor que a equipe e menos ampliado (a arte tem 48 px)
  let row = r0,
    col;
  if (pose === "atk") col = 6 + (q % 2);
  else if (pose === "anda") col = Math.hypot(e.vx || 0, e.vy || 0) < 3 ? q % 2 : 2 + (q % 4);
  else if (pose === "pisca") col = q % 2;
  else if (pose === "dor") {
    row = r0 + 1;
    col = 0;
  } else if (pose === "morte") {
    row = r0 + 1;
    col = 1 + Math.min(3, q);
  } else if (pose === "mania") {
    row = r0 + 1;
    col = 5 + (q % 3);
  } else col = q % 2;
  return tinta(celulaArte(img, 8, 6, col, row, tam, tam, 0.85));
} // grade simples: o recorte inteligente trazia pedaços de outras poses nestas folhas (ver docs/ARTES_PARA_REFAZER.md)
// ---------------------------------------------------------------- aquecimento dos recortes
// Cada quadro de arte da horda é recortado, ampliado e ganha silhuetas (sombra, véu, brilho do golpe) na primeira vez que
// aparece: no primeiro quadro com inimigos eram ~250 telas criadas de uma vez (uma travada de centenas de ms), e mais um
// tanto a cada pose nova. A fila abaixo prepara tudo aos poucos, com orçamento de tempo por quadro: mais durante a abertura
// do mapa, pausas e cenas, pouco durante o jogo. Só desenho: nada roda na simulação.
const AQ: { f: () => boolean; n: number }[] = [];
export function aquecerHorda() {
  if (SIM.ativo) return;
  AQ.length = 0;
  for (let k = 0; k < 3; k++) {
    const tam = Math.round([17, 20, 23][k] * 1.55);
    for (const row of [2 * k, 2 * k + 1])
      for (let col = 0; col < 8; col++)
        AQ.push({
          n: 0,
          f: () => {
            const img = folhaU("inimigos");
            if (!img) return false; // arte ainda chegando: tenta de novo mais tarde
            const c = tinta(celulaArte(img, 8, 6, col, row, tam, tam, 0.85));
            if (!c) return true;
            if (Q > 1 && c._src) versaoHi(c, Q * 1.25);
            silhuetaSuave(c); // a sombra (a silhueta escura cheia não é mais usada)
            silhueta(c, "#140c1c");
            branco(c);
            const rim = contornoLeitura(c);
            if (rim) silhueta(c, rim);
            return true;
          }
        });
  }
}
export function passoAquecer(ms: number) {
  if (!AQ.length) return;
  const t0 = performance.now();
  while (AQ.length && performance.now() - t0 < ms) {
    const it = AQ.shift()!;
    if (!it.f() && ++it.n < 30) AQ.push(it);
  }
}
// ---------------------------------------------------------------- nascimento, passo e animação
export function defInimigo(k: number) {
  const u = UNIV[R.universo];
  return (
    (u.combate && u.combate.inimigos[k]) || {
      nome: "inimigo" + k,
      corpo: "humanoide",
      andar: "caminha",
      golpe: "contato",
      morte: "puff",
      mania: "",
      detalhes: []
    }
  );
}
export function prepararCriatura(e: Inimigo, def, tam: number) {
  e.def = def;
  e.tam = tam;
  e.passo = Math.random() * 4;
  e.fase = Math.random() * 6.28;
  e.cdG = rnd(1, 3);
  e.surgindo = e.chefe || e.mini ? 0 : 0.45;
  e.tMania = rnd(4, 12);
  e.semente = Math.floor(Math.random() * 3) + 1;
  if (def.mania === "finge_estatua") e.estatua = true;
  if (R.universo.startsWith("reino_") && e.tipo === 2) {
    const l = escolha(D.linhas);
    e.eco = l.id;
  }
  e.spr = spriteCriatura(def, tam, e.cor, 0, "anda", e.semente);
}
// dano em % da vida: chefes e mini-chefes contam como no máximo 6 inimigos comuns (senão o próprio fogo os derrete)
export function pctMax(o: Inimigo, p: number) {
  return o.chefe || o.mini ? Math.min(o.max, DIF.hp * dificuldade() * 6) * p : o.max * p;
}
export function fala(e: Inimigo, txt: string, cor: string) {
  J.falas = J.falas || [];
  J.ultFala = J.ultFala || {};
  if (J.t - (J.ultFala[txt] ?? -9) < 8 || J.t - (J.ultFalaG ?? -9) < 2.5 || J.falas.length >= 2) return;
  J.ultFala[txt] = J.t;
  J.ultFalaG = J.t;
  /* menos balões: tela mais limpa */ J.falas.push({ e, txt, cor: cor || "#fff8e6", vida: 1.6 });
}
export const XINGOS = ["Rato de porão!", "Cabeça de bagre!", "Marujo de água doce!", "Arrr! #@%!", "Perna de pau!", "Croc, croc!"];
export const CONSELHOS = [
  "Encoste na bobina!",
  "Fique parado na água!",
  "Raio + água = spa!",
  "Corra até o chefe!",
  "Abrace o barril!",
  "Desligue a esquiva!"
];
export function temPequeninoPerto(e: Inimigo) {
  return ativos().some(s => linhagemDe(s) === "pequeninos" && dist2(s, e) < 55 * 55);
}
// retorna {m: multiplicador da velocidade normal, dx, dy: deslocamento extra}
export const PASSO = { m: 1, dx: 0, dy: 0 };
export function passoCriatura(e: Inimigo, dt: number, P: Ponto) {
  const d = e.def;
  PASSO.m = 1;
  PASSO.dx = 0;
  PASSO.dy = 0;
  if (!d) return PASSO;
  const dist = Math.hypot(P.x - e.x, P.y - e.y);
  if (e.surgindo > 0) {
    e.surgindo -= dt;
    PASSO.m = 0;
    return PASSO;
  }
  if (e.chefe || e.mini) {
    if (e.parado || (e.oculto && !e.mergulho)) PASSO.m = 0;
    if (e.dash) {
      PASSO.m = 0;
      PASSO.dx = e.dash.vx * dt;
      PASSO.dy = e.dash.vy * dt;
    }
    if (e.bebado > 0) {
      PASSO.m = 0.35;
      PASSO.dx = Math.sin(J.t * 5) * 20 * dt;
    }
    if (d.mania === "persegue") PASSO.m *= 1.6;
    if (dist > 110 && !e.parado) PASSO.m *= Math.min(3.2, 1 + (dist - 110) / 40); // longe da luta: o chefe acelera para alcançar
    if (d.mania === "conselho") {
      e.tMania -= dt;
      if (e.tMania <= 0) {
        e.tMania = rnd(5, 8);
        fala(e, escolha(CONSELHOS), "#e8a0ff");
      }
    }
    if (d.mania === "foge_fogo") {
      if (e.medo > 0) {
        e.medo -= dt;
        PASSO.m = -1.2;
      } else if (
        soloEm(Math.floor(e.x / CEL), Math.floor(e.y / CEL)) === "fogo" ||
        (e.status && e.status.el === "fogo" && J.t - e.status.t < 0.3)
      ) {
        e.medo = 1.6;
        fala(e, "Fogos não!", "#ff8a3d");
      }
    }
    return PASSO;
  }
  e.passo += (Math.hypot(e.vx || 0, e.vy || 0) * dt) / 5;
  if (e.caido > 0) {
    e.caido -= dt;
    PASSO.m = 0;
    return PASSO;
  }
  if (e.danca > 0) {
    e.danca -= dt;
    PASSO.m = 0;
    if (Math.random() < dt * 3) particulas(e.x + rnd(-3, 3), e.y - e.tam * 0.6, "#f2e7c9", 1, 20);
    return PASSO;
  }
  if (e.atk > 0) {
    e.atk -= dt;
    PASSO.m = 0;
    if (e.atk <= 0) golpeCriatura(e, P, dist);
    return PASSO;
  }
  if (e.dash) {
    e.dash.t -= dt;
    PASSO.m = 0;
    PASSO.dx = e.dash.vx * dt;
    PASSO.dy = e.dash.vy * dt;
    if (e.dash.t <= 0) e.dash = null;
    return PASSO;
  }
  if (e.pulo) {
    const p = e.pulo;
    p.t += dt;
    const q = Math.min(1, p.t / p.dur);
    e.x = p.x0 + (p.x1 - p.x0) * q;
    e.y = p.y0 + (p.y1 - p.y0) * q;
    e.z = Math.sin(q * Math.PI) * 12;
    PASSO.m = 0;
    if (q >= 1) {
      e.pulo = null;
      e.z = 0;
      particulas(e.x, e.y + 3, "#d8c8a0", 6, 40);
      if (Math.hypot(P.x - e.x, P.y - e.y) < 10) feriJogador(e.dano * 0.8, e.el);
    }
    return PASSO;
  }
  if (e.pavio > 0) {
    e.pavio -= dt;
    PASSO.m = 0.2;
    if (e.pavio <= 0) estourarCriatura(e);
    return PASSO;
  }
  // golpes à distância e de perto
  e.cdG -= dt;
  if (e.cdG <= 0 && !J.fim) {
    const g = d.golpe;
    if (g === "bote" && dist < 34) {
      e.atk = 0.4;
      e.cdG = rnd(2, 2.8);
    } else if (g === "cuspe" && dist > 40 && dist < 120) {
      e.atk = 0.35;
      e.cdG = rnd(2.8, 4.2);
    } else if (g === "salto" && dist > 22 && dist < 75) {
      e.atk = 0.3;
      e.cdG = rnd(3, 4.2);
      e.alvoPulo = { x: P.x, y: P.y };
      perigo({ tipo: "circ", x: P.x, y: P.y, r: 10, t: 0.9, cor: "#ff8a6a" });
    } else if (g === "descarga" && dist < 28) {
      e.atk = 0.45;
      e.cdG = rnd(2.6, 3.4);
      perigo({ tipo: "circ", x: e.x, y: e.y, r: 22, t: 0.45, cor: "#fff3a0" });
    } else if (g === "explode" && dist < 16) {
      e.pavio = 0.7;
      e.cdG = 99;
    }
  }
  // jeito de andar
  e.fase += dt * (d.andar === "salta" ? 5 : 8);
  if (d.andar === "salta") PASSO.m = Math.sin(e.fase) > 0 ? 1.7 : 0.05;
  if (d.andar === "pula") PASSO.m = 0.6 + 0.8 * Math.abs(Math.sin(e.fase * 0.5));
  if (d.andar === "cambaleia") {
    PASSO.dx += Math.sin(e.fase * 0.4) * 6 * dt;
    PASSO.m = 0.85;
  }
  if (d.andar === "lateral") {
    const k = Math.sin(e.fase * 0.25) * 18 * dt;
    PASSO.dx += (-(P.y - e.y) / (dist || 1)) * k;
    PASSO.dy += ((P.x - e.x) / (dist || 1)) * k;
  }
  if (d.andar === "voa") {
    PASSO.dx += Math.sin(e.fase * 0.3) * 10 * dt;
    PASSO.dy += Math.cos(e.fase * 0.27) * 8 * dt;
  }
  if (d.andar === "cava") {
    e.cavando = dist > 30;
    if (e.cavando && Math.random() < dt * 6) particulas(e.x, e.y + 2, "#8a6a48", 1, 20);
  }
  if (e.pressa > 0) {
    e.pressa -= dt;
    PASSO.m *= 1.35;
  }
  // manias
  e.tMania -= dt;
  const mania = d.mania;
  switch (mania) {
    case "danca":
      if (e.tMania <= 0) {
        e.tMania = rnd(8, 16);
        if (Math.random() < 0.55) {
          e.danca = 1.6;
          if (Math.random() < 0.4) fala(e, "♪", "#ffe9a0");
        } else {
          e.caido = 0.9;
          particulas(e.x, e.y + 3, "#d8ccaa", 5, 30);
        }
      }
      break;
    case "tropeca":
      if (e.tMania <= 0) {
        e.tMania = rnd(9, 18);
        e.caido = 1;
        particulas(e.x, e.y + 3, "#a8a090", 5, 30);
      }
      break;
    case "xinga":
      if (e.tMania <= 0) {
        e.tMania = rnd(10, 22);
        if (dist < 120) fala(e, escolha(XINGOS), "#ffe066");
      }
      break;
    case "uiva":
      if (e.tMania <= 0) {
        e.tMania = rnd(9, 15);
        e.danca = 0.8;
        fala(e, "Auuu!", "#cfe0ff");
        for (const o of J.inimigos) if (o !== e && o.tipo === e.tipo && dist2(o, e) < 70 * 70) o.pressa = 3;
      }
      break;
    case "ilusao":
      if (e.tMania <= 0) {
        e.tMania = rnd(4, 8);
        particulas(e.x, e.y, "#c8b0ff", 6, 40);
        const a = Math.random() * 6.28;
        e.x += Math.cos(a) * 18;
        e.y += Math.sin(a) * 18;
        particulas(e.x, e.y, "#c8b0ff", 6, 40);
      }
      break;
    case "foge_fogo":
    case "medo_pequeninos": {
      if (e.medo > 0) {
        e.medo -= dt;
        PASSO.m = -1.3;
      } else if (mania === "medo_pequeninos" && temPequeninoPerto(e)) {
        e.medo = 1.5;
        if (Math.random() < 0.3) fala(e, "!!", "#ffe066");
      } else if (
        mania === "foge_fogo" &&
        (soloEm(Math.floor(e.x / CEL), Math.floor(e.y / CEL)) === "fogo" || (e.status && e.status.el === "fogo" && J.t - e.status.t < 0.5))
      ) {
        e.medo = 2;
        fala(e, "Fogo!", "#ff8a3d");
      }
      break;
    }
    case "folego": {
      if (J.paradoT > 0.8) {
        PASSO.m = 0.2;
        PASSO.dx += Math.sin(e.fase * 0.5) * 14 * dt;
        if (e.tMania <= 0) {
          e.tMania = rnd(3, 6);
          fala(e, "?", "#e8e8ff");
        }
      }
      break;
    }
    case "rouba": {
      if (e.fuga > 0) {
        e.fuga -= dt;
        PASSO.m = -1.5;
        break;
      }
      let g: Gema | null = null,
        bd = 90 * 90;
      for (const x of J.gemas) {
        const dd2 = dist2(x, e);
        if (dd2 < bd) {
          bd = dd2;
          g = x;
        }
      }
      if (g) {
        const dx = g.x - e.x,
          dy = g.y - e.y,
          dd = Math.hypot(dx, dy) || 1;
        PASSO.m = 0;
        PASSO.dx = (dx / dd) * e.v * 1.6 * dt;
        PASSO.dy = (dy / dd) * e.v * 1.6 * dt;
        if (dd < 5) {
          g.pega = true;
          e.roubou = (e.roubou || 0) + g.v;
          fala(e, "Hihihi!", "#ffe9a0");
          e.fuga = 2.5;
        }
      }
      break;
    }
    case "enxame": {
      let cx = 0,
        cy = 0,
        n = 0;
      for (const o of J.inimigos) {
        if (o !== e && o.tipo === e.tipo && Math.abs(o.x - e.x) < 40 && Math.abs(o.y - e.y) < 40) {
          cx += o.x;
          cy += o.y;
          n++;
          if (n > 6) break;
        }
      }
      if (n) {
        PASSO.dx += (cx / n - e.x) * 0.8 * dt;
        PASSO.dy += (cy / n - e.y) * 0.8 * dt;
      }
      break;
    }
    case "canto":
      if (dist < 90 && dist > 14 && !J.fim) {
        P.x += ((e.x - P.x) / dist) * 5 * dt;
        P.y += ((e.y - P.y) / dist) * 5 * dt;
        if (Math.random() < dt * 2) particulas(e.x, e.y - e.tam * 0.6, "#c8b0ff", 1, 15);
      }
      break;
    case "rodopia":
      if (e.tMania <= 0) {
        e.tMania = rnd(6, 10);
        e.giro = 2;
      }
      if (e.giro > 0) {
        e.giro -= dt;
        if (J.cena)
          for (const p of J.cena.lista)
            if (!p.mat.fixo && dist2(p, e) < 18 * 18) {
              const dx = p.x - e.x,
                dy = p.y - e.y,
                dd = Math.hypot(dx, dy) || 1;
              p.vx += ((-dy / dd) * 80 + (dx / dd) * 40) * dt;
              p.vy += ((dx / dd) * 80 + (dy / dd) * 40) * dt;
            }
        if (Math.random() < dt * 12) particulaAr && J.cena && particulaAr("poeira", e.x + rnd(-4, 4), e.y, rnd(0, 6));
      }
      break;
    case "incendeia":
    case "molhado":
    case "eletrifica":
      e.tRastro = (e.tRastro || 0) - dt;
      if (e.tRastro <= 0) {
        e.tRastro = 0.6;
        aplicarElementoNoSolo(e.x, e.y + 2, mania === "incendeia" ? "fogo" : mania === "molhado" ? "agua" : "raio");
      }
      break;
    case "formacao":
      PASSO.dy += (Math.round(e.y / 12) * 12 - e.y) * 3 * dt;
      break;
    case "finge_estatua":
      if (e.estatua) {
        PASSO.m = 0;
        if (dist < 40 || e.hp < e.max) {
          e.estatua = false;
          particulas(e.x, e.y, "#a8a090", 10, 50);
          tremor(1);
        }
      }
      break;
    case "camuflagem": {
      const t = soloEm(Math.floor(e.x / CEL), Math.floor(e.y / CEL));
      e.oculta = (t === "grama" || t === "vinha") && dist > 24;
      break;
    }
    case "pedra_luz": {
      const t = soloEm(Math.floor(e.x / CEL), Math.floor(e.y / CEL));
      if (t === "luz" || (e.status && e.status.el === "luz")) {
        petrificar(e);
      }
      break;
    }
    case "pisca":
      if (e.tMania <= 0) {
        e.tMania = rnd(2, 5);
        e.piscaT = 0.18;
      }
      break;
  }
  if (e.piscaT > 0) e.piscaT -= dt;
  return PASSO;
}
export function golpeCriatura(e: Inimigo, P: Ponto, dist: number) {
  const d = e.def,
    g = d.golpe;
  if (g === "bote") {
    const dx = P.x - e.x,
      dy = P.y - e.y,
      dd = Math.hypot(dx, dy) || 1;
    e.dash = { vx: (dx / dd) * 150, vy: (dy / dd) * 150, t: 0.22 };
  } else if (g === "cuspe") {
    let alvo = P,
      amigo = false;
    if (d.mania === "cospe_aliado" && Math.random() < 0.35) {
      const o = maisProximoInimigo(e, 90);
      if (o) {
        alvo = o;
        amigo = true;
        fala(e, "Ptui!", "#e8e8ff");
      }
    }
    const a = Math.atan2(alvo.y - e.y, alvo.x - e.x);
    bala(e, e.x, e.y - e.tam * 0.3, a, 70, e.dano * 0.45, projCuspe(e), e.el, { contraInimigo: amigo });
  } else if (g === "salto" && e.alvoPulo) {
    e.pulo = { x0: e.x, y0: e.y, x1: e.alvoPulo.x, y1: e.alvoPulo.y, t: 0, dur: 0.6 };
    e.alvoPulo = null;
  } else if (g === "descarga") {
    raio(e.x, e.y, e.x + rnd(-20, 20), e.y + rnd(-20, 20), "#fff3a0");
    anel(e.x, e.y, 22, "#fff3a0", 0.3);
    if (Math.hypot(P.x - e.x, P.y - e.y) < 22) feriJogador(e.dano * 0.7, "raio");
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57;
      aplicarElementoNoSolo(e.x + Math.cos(a) * 12, e.y + Math.sin(a) * 12, "raio");
    }
  }
}
export function maisProximoInimigo(o: Ponto | Selo, alc: number) {
  let best: Inimigo | null = null,
    bd = alc * alc;
  for (const e of J.inimigos) {
    if (e === o || e.hp <= 0) continue;
    const d = dist2(o, e);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}
export function projCuspe(e: Inimigo) {
  const d = e.def,
    el = e.el;
  if (d.detalhes.includes("lanterna")) return "chama";
  if (d.corpo === "ave") return "pena";
  if (d.corpo === "golem") return d.detalhes.includes("gelo") || d.detalhes.includes("pelo") ? "gelo" : "pedra";
  if (d.detalhes.includes("chapeu") && d.detalhes.includes("cajado")) return "pocao";
  if (d.detalhes.includes("tapa_olho")) return "bala";
  if (el === "fogo") return "chama";
  if (el === "natureza") return "folha";
  if (el === "raio") return "raio";
  return "gota";
}
export function estourarCriatura(e: Inimigo) {
  const P = J.jogador;
  anel(e.x, e.y, 18, "#c8f07a", 0.4);
  particulas(e.x, e.y, COR[e.el], 14, 90);
  if (J.cena) for (let i = 0; i < 8; i++) particulaAr("esporos", e.x + rnd(-8, 8), e.y + rnd(-8, 8), rnd(0, 6));
  if (Math.hypot(P.x - e.x, P.y - e.y) < 18) feriJogador(e.dano * 1.1, e.el);
  const f = FONTE;
  defFonte("ambiente");
  for (const o of J.inimigos) if (o !== e && o.hp > 0 && dist2(o, e) < 18 * 18) danoSimples(o, pctMax(o, 0.3));
  defFonte(f);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26;
    mudarSolo(e.x + Math.cos(a) * 8, e.y + Math.sin(a) * 8, "vinha", 8);
  }
  e.hp = 0;
  morrer(e);
}
export function petrificar(e: Inimigo) {
  if (e.hp <= 0) return;
  evento("petrificado");
  texto(e.x, e.y - 12, "Virou pedra!", "#d8d0c0", 13);
  particulas(e.x, e.y, "#a8a090", 14, 60);
  const spr = silhuetaMundo(spriteDe(e, "anda", 0), "#8a8478");
  criarEstatua(e.x, e.y, spr, "rocha");
  e.semCadaver = true;
  e.hp = 0;
  morrer(e);
}
export function spriteDe(e: Inimigo, pose: string, q: number) {
  const arte = arteCriatura(e, pose, q);
  if (arte) return arte;
  return spriteCriatura(e.def, e.tam, e.cor, q, pose, e.semente);
}
// ---------------------------------------------------------------- derrota: cada inimigo cai do seu jeito
export function aoMorrerCriatura(e: Inimigo) {
  const d = e.def;
  if ((e.elite || e.mini) && !e.chefe) estouroSaque(e);
  if (!d || e.semCadaver) return;
  const C = J.cena;
  if (e.roubou) {
    const n = Math.min(8, Math.ceil(e.roubou));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28;
      J.gemas.push({ x: e.x, y: e.y, vx: Math.cos(a) * 50, vy: Math.sin(a) * 50, v: (e.roubou / n) * 1.5, cor: "#9fe0ff" });
    }
    fala(e, "Ai, ai!", "#ffe9a0");
  }
  if (d.mania === "remonta" && !e.remontado && !e.clone) {
    const x = e.x,
      y = e.y,
      k = e.tipo;
    agendar(2.4, () => {
      if (!J || J.fim) return;
      spawnInimigo(k);
      const o = J.inimigos[J.inimigos.length - 1];
      o.x = x;
      o.y = y;
      o.hp = o.max * 0.4;
      o.remontado = true;
      o.surgindo = 0.6;
      particulas(x, y, "#e2dac6", 8, 40);
    });
  }
  if (d.mania === "pururauca" && Math.random() < 0.4) {
    evento("pururauca");
    criarEstatua(e.x, e.y, silhuetaMundo(spriteDe(e, "anda", 0), "#8a8478"), "rocha");
    return;
  }
  if (d.mania === "coco" && J.cena && Math.random() < 0.6) criarProp("fruta", e.x, e.y);
  if (d.morte === "ouro") {
    criarEstatua(e.x, e.y, silhuetaMundo(spriteDe(e, "anda", 0), "#e0b040"), "metal");
    return;
  }
  if (d.mania === "esporos") for (let i = 0; i < 6; i++) J.cena && particulaAr("esporos", e.x + rnd(-6, 6), e.y + rnd(-6, 6), rnd(0, 6));
  J.cadaveres = J.cadaveres || [];
  abrirVagaCadaver();
  const spr = spriteDe(e, "dor", 0),
    dur = e.chefe ? 1.6 : e.mini ? 1 : 0.55;
  const foto = { chefe: e.chefe, mini: e.mini, eraChefe: e.eraChefe, tipo: e.tipo, tam: e.tam, especial: e.especial, clone: e.clone };
  const temArte = !!arteCriatura(foto, "morte", 0);
  J.cadaveres.push({
    x: e.x,
    y: e.y,
    spr,
    estilo: d.morte,
    t: 0,
    max: temArte ? (e.chefe ? 1.4 : e.mini ? 0.9 : 0.5) : dur,
    flip: e.x > J.jogador.x,
    esc: e.esc || 1,
    cor: e.cor,
    el: e.el,
    foto: temArte ? foto : null
  });
  switch (d.morte) {
    case "desmonta":
    case "estilhaca":
      if (C)
        for (let i = 0; i < (e.chefe ? 24 : 7); i++) {
          const a = Math.random() * 6.28,
            v = rnd(30, 80);
          C.destrocos.push({
            x: e.x,
            y: e.y,
            z: rnd(2, 8),
            vx: Math.cos(a) * v,
            vy: Math.sin(a) * v,
            vz: rnd(30, 80),
            cor: d.morte === "desmonta" ? "#e2dac6" : Math.random() < 0.5 ? e.cor : tom(e.cor, 0.6),
            tam: Math.random() < 0.4 ? 2 : 1,
            vida: rnd(2, 4)
          });
        }
      break;
    case "puff":
      if (C) for (let i = 0; i < 4; i++) fumaca(C, e.x + rnd(-3, 3), e.y + rnd(-3, 1), 4, "#d8d0e0");
      break;
    case "penas":
      if (C)
        for (let i = 0; i < 6; i++) {
          const p = particulaAr("folhas", e.x + rnd(-3, 3), e.y, rnd(4, 10));
          p.cor = Math.random() < 0.5 ? e.cor : "#f4f0e8";
        }
      break;
    case "folhas":
      if (C) for (let i = 0; i < 8; i++) particulaAr("folhas", e.x + rnd(-4, 4), e.y, rnd(2, 10));
      break;
    case "derrete":
      mudarSolo(e.x, e.y, e.el === "fogo" ? "fogo" : frio() ? "gelo" : "agua");
      break;
    case "chama":
      mudarSolo(e.x, e.y, "fogo");
      if (C) for (let i = 0; i < 8; i++) brasa(e.x + rnd(-3, 3), e.y, rnd(0, 6));
      break;
    case "estoura":
      anel(e.x, e.y, 10, "#bfe6ff", 0.3);
      if (C) for (let i = 0; i < 4; i++) C.ondas.push({ x: e.x + rnd(-3, 3), y: e.y + rnd(-2, 2), r: 1, vida: 0.8 });
      break;
    case "sapo":
      J.sapos = J.sapos || [];
      J.sapos.push({ x: e.x, y: e.y, vida: 3, f: Math.random() * 6 });
      if (C) fumaca(C, e.x, e.y, 5, "#a8e0a0");
      break;
    case "desmancha":
      if (C)
        for (let i = 0; i < 10; i++) {
          const p = particulaAr("poeira", e.x + rnd(-4, 4), e.y + rnd(-2, 2), rnd(0, 8));
          p.cor = Math.random() < 0.5 ? "#d8c8a0" : tom(e.cor, 0.8);
        }
      break;
  }
}
export function criarEstatua(x: number, y: number, spr: HTMLCanvasElement, material: string) {
  if (!J.cena) return;
  const p = criarProp(material === "metal" ? "metal" : "rocha", x, y);
  if (!p) return;
  p.spriteFixo = spr;
  if (material === "metal") p.ouro = true;
  return p;
}
export function atualizarCriaturas(dt: number) {
  if (J.cadaveres) {
    for (const c of J.cadaveres) c.t += dt;
    J.cadaveres = J.cadaveres.filter(c => c.t < c.max);
  }
  if (J.falas) {
    for (const f of J.falas) f.vida -= dt;
    J.falas = J.falas.filter(f => f.vida > 0);
  }
  if (J.sapos) {
    for (const s of J.sapos) {
      s.vida -= dt;
      s.f += dt;
      const h = Math.sin(s.f * 6);
      if (h > 0) {
        s.x += Math.cos(s.f) * 18 * dt;
        s.y += Math.sin(s.f * 0.7) * 10 * dt;
      }
    }
    J.sapos = J.sapos.filter(s => s.vida > 0);
  }
  const vj = Math.hypot(J.pvx, J.pvy);
  J.paradoT = vj < 5 ? (J.paradoT || 0) + dt : 0;
  // personagem especial do universo (ex.: o Saci selvagem que rouba cristais na Amazônia)
  const u = UNIV[R.universo],
    esp = u.combate && u.combate.especial;
  if (esp && !J.fim) {
    J.tEsp = (J.tEsp ?? esp.intervalo * 0.5) - dt;
    if (J.tEsp <= 0) {
      J.tEsp = esp.intervalo * rnd(0.8, 1.2);
      spawnInimigo(0);
      const e = J.inimigos[J.inimigos.length - 1];
      e.especial = true;
      e.def = Object.assign({}, esp);
      e.tam = 13;
      e.cor = "#6a3a2a";
      e.v = 55;
      e.hp = e.max = DIF.hp * 0.8 * dificuldade();
      e.spr = spriteCriatura(e.def, 13, e.cor, 0, "anda", 1);
      e.surgindo = 0;
      const a = Math.random() * 6.28;
      e.x = J.jogador.x + Math.cos(a) * 90;
      e.y = J.jogador.y + Math.sin(a) * 90;
      fala(e, "Hihihi!", "#ffe9a0");
      if (J.cena) J.cena.vort.push({ x: e.x, y: e.y, r: 6, vmax: 90, vida: 3, fogo: false, f: 0, segue: e });
    }
  }
  if (J.cena)
    for (const w of J.cena.vort)
      if (w.segue) {
        if (w.segue.hp > 0) {
          w.x = w.segue.x;
          w.y = w.segue.y + 2;
        } else w.vida = Math.min(w.vida, 0.3);
      }
}
// ---------------------------------------------------------------- desenho
export function poseDe(e: Inimigo) {
  if (e.ia && e.ia.trocaFase > 0) return "fase";
  if (e.caido > 0 || (e.flash > 0 && J.t - (e.dorT ?? -9) < 0.15)) return "dor";
  /* pose de dor no máximo a cada 0,6 s: com golpes seguidos o inimigo ficava sempre agachado */ if (
    e.atk > 0 ||
    e.pavio > 0 ||
    (e.ia && e.ia.anuncio > 0)
  )
    return "atk";
  if (e.danca > 0) return "mania";
  if (e.piscaT > 0) return "pisca";
  return "anda";
}
// geometria do inimigo no quadro (sprite, tamanho, altura, balanço, transparência): calculada uma vez por quadro e usada
// pelo passe de sombras e pelo corpo. Só leitura: nada aqui muda o estado do inimigo nem sorteia.
type GeoIni = {
  x: number;
  y: number;
  d: NonNullable<Inimigo["def"]>;
  pose: string;
  q: number;
  voa: boolean;
  spr: HTMLCanvasElement;
  w: number;
  h: number;
  z: number;
  sx: number;
  sy: number;
  dx: number;
  /** inclinação do corpo (radianos), no lugar do antigo achatamento */
  rot: number;
  sombraW: number;
  rim: string | null;
  clip: number;
  a: number;
  a2: number;
  virar: boolean;
  /** detalhe fino (véu, quadro intermediário, sombra projetada): 1 perto do herói, cai a 0 longe quando a horda é grande */
  det: number;
};
let quadroGeo = 0,
  SOMBRAS_EM_LOTE = false,
  RAIO_DET = 1e4;
function geoInimigo(e: Inimigo, ox: number, oy: number, P: Ponto): GeoIni | null {
  const x = e.x - ox,
    y = e.y - oy;
  if (x < -40 || y < -50 || x > VW + 40 || y > VH + 40) return null;
  const d = e.def;
  if (!d) return null;
  let a = 1;
  if (e.oculto && !e.mergulho) {
    if (e.revoada) return null;
    a = 0.15;
  }
  const pose = poseDe(e),
    q = Math.floor(e.passo || 0) % 4,
    voa = d.andar === "voa",
    flut = d.andar === "flutua";
  let spr = e.eco && !e.chefe ? spriteLinha(e.eco, "comum") : spriteDe(e, pose, pose === "mania" ? Math.floor(J.t * 6) % 4 : q);
  if (e.estatua) spr = silhuetaMundo(spr, "#8a8478");
  const w = Math.round(spr.width * (e.esc || 1) * (e.eco ? 0.9 : 1)),
    h = Math.round(spr.height * (e.esc || 1) * (e.eco ? 0.9 : 1));
  let z = e.z || 0,
    sx = 1,
    sy = 1,
    dx = 0;
  if (voa) z += 7 + Math.sin(J.t * 5 + e.fase) * 1.5;
  if (flut) z += 3 + Math.sin(J.t * 2 + e.fase) * 2;
  if (d.andar === "pula" || (d.andar === "salta" && !e.chefe)) z += Math.max(0, Math.sin(e.fase)) * (d.andar === "salta" ? 6 : 3);
  // Movimento sem amassar o desenho: o corpo sobe e desce no ritmo dos passos e inclina um pouco, mas largura e altura
  // da arte não mudam. Antes "corre" achatava 5% e alargava 6%, "rasteja" pulsava ±7% e a passada/respiração apertavam
  // a altura: a arte pintada parecia "sentada em cima". Só escala uniforme de 1–2% em impacto curto (golpe).
  let rot = 0;
  const anda = pose === "anda" && Math.hypot(e.vx || 0, e.vy || 0) >= 3,
    lado = e.x > P.x ? -1 : 1;
  if (d.andar === "corre" && anda) {
    z += Math.abs(Math.sin((e.fase || 0) * 1.6)) * 1.2;
    rot = 0.06 * lado; // corre inclinado para a frente
  }
  if (d.andar === "rasteja") {
    dx += Math.sin(e.fase || 0) * 0.8; // serpenteia de lado, rente ao chão
    rot = Math.sin((e.fase || 0) * 0.5) * 0.04;
  }
  if (d.andar === "cambaleia") {
    dx += Math.round(Math.sin(e.fase * 0.4) * 1);
    rot = Math.sin(e.fase * 0.4) * 0.05;
  }
  if ((d.andar === "caminha" || d.andar === "marcha") && pose === "anda") {
    const pa = Math.abs(Math.sin((e.fase || 0) * 1.2));
    z += pa * 1.1;
    rot = Math.sin((e.fase || 0) * 1.2) * 0.025; // balança de um pé para o outro
  } // passada: sobe e desce no ritmo dos pés
  if (pose === "pisca" || (pose === "anda" && !anda)) z += (Math.sin(J.t * 2.4 + (e.fase || 0)) + 1) * 0.25; // parado: respira subindo meio pixel
  if (pose === "atk" && !e.chefe) dx += Math.sin(J.t * 30 + e.fase) * 0.5; // tremor leve e contínuo (antes sorteava a cada quadro e o bicho 'pulava')
  if (e.chefe || e.mini) z += Math.sin(J.t * 2.2) * 1.2;
  if (e.giro > 0) {
    sx = Math.cos(J.t * 18) < 0 ? -1 : 1; // rodopio: vira de lado a lado (antes encolhia até largura zero)
    rot = Math.sin(J.t * 18) * 0.12;
  }
  if (e.flash > 0) {
    const k = 1 + 0.02 * Math.min(1, e.flash / 0.08); // golpe: 2% maior por um instante, igual nos dois eixos
    sx *= k;
    sy = k;
  }
  const sombraW = Math.max(4, w * 0.55 * (voa ? 0.7 : 1)),
    rim = contornoLeitura(spr);
  // nascendo: sobe do chão (ou desce do céu, se voa)
  let clip = 1;
  if (e.surgindo > 0) {
    clip = 1 - e.surgindo / 0.45;
    if (voa) z += e.surgindo * 60;
  }
  let a2 = a;
  if (e.oculta) a2 = 0.3;
  if ((flut && d.corpo === "espectro") || e.eco) a2 = Math.min(a2, 0.82);
  if (e.clone) a2 = Math.min(a2, 0.6 + 0.2 * Math.sin(J.t * 9));
  if (e.congela > 0) a2 *= 0.75;
  // orçamento de detalhe: com poucos inimigos, todos têm tudo; com a horda crescendo, o raio de detalhe encolhe aos poucos
  // (antes, acima de 110 inimigos o detalhe de todos desligava de uma vez e a tela dava um estalo)
  let det = 1;
  if (!e.chefe && !e.mini && !e.elite && RAIO_DET < 1e4)
    det = Math.max(0, Math.min(1, 1 - (Math.hypot(e.x - P.x, e.y - P.y) - RAIO_DET) / 40));
  // inclinar custa um desenho girado por inimigo (~3 ms com 200 na tela): na horda grande só quem tem detalhe inclina;
  // os outros seguem subindo e descendo no ritmo dos passos
  if (det <= 0 && !e.chefe && !e.mini && !e.elite && !(e.giro > 0)) rot = 0;
  return { x, y, d, pose, q, voa, spr, w, h, z, sx, sy, dx, rot, sombraW, rim, clip, a, a2, virar: e.x > P.x, det };
}
// sombras de todos os inimigos num passe só, no chão, antes dos corpos. Antes cada inimigo trocava a suavização e
// salvava/restaurava o pincel duas vezes no meio da fila: com a horda cheia era ~40% do custo dos inimigos.
// A sombra fica embaixo de todos os corpos, como chão de verdade. Só desenho: nada aqui roda na simulação.
export function sombrasInimigos(ox: number, oy: number, P: Ponto) {
  quadroGeo++;
  SOMBRAS_EM_LOTE = true;
  const nIni = J.inimigos.length;
  // o raio de detalhe encolhe de "a tela toda" (60 inimigos) até zero (110): a horda grande fica tão leve quanto antes,
  // mas a passagem é gradual, sem o estalo do corte de uma vez. Medido: manter detalhe perto do herói na horda grande
  // custava ~50% a mais por quadro
  RAIO_DET = nIni <= 60 ? 1e4 : nIni >= 110 ? -100 : 320 - ((nIni - 60) / 50) * 360;
  const lista: [Inimigo, GeoIni][] = [];
  for (const e of J.inimigos) {
    const g = geoInimigo(e, ox, oy, P);
    e._g = g;
    e._gq = quadroGeo;
    if (g) lista.push([e, g]);
  }
  const suave = lg.imageSmoothingEnabled;
  lg.imageSmoothingEnabled = true;
  lg.globalAlpha = 1;
  for (const [, g] of lista) sombraContatoLote(g.x, g.y + g.h * 0.32, g.sombraW * 1.1, (g.rim ? 0.55 : 0.45) * g.a);
  lg.imageSmoothingEnabled = suave;
  if (!SIM.ativo) aneisElite(lista);
  const T0 = lg.getTransform(),
    somb = sombraProjetadaPrep();
  if (somb)
    for (const [e, g] of lista) {
      if (g.z >= 2 || e.oculta || e.cavando || g.clip < 1 || g.det <= 0) continue;
      sombraProjetadaLote(
        T0,
        somb,
        g.spr,
        g.x + g.dx,
        g.y + g.h * 0.35 + g.h * (1 - (g.spr.base || 1)),
        g.w,
        g.h,
        g.virar,
        e.chefe || e.mini ? 1 : 0.85,
        g.a2 * g.det,
        e
      );
    }
  lg.setTransform(T0);
  lg.globalAlpha = 1;
}
// elite legível na horda: anel fino cor de ferrugem no chão com 2 marcas girando (espelho do anel da equipe, que tem 3
// marcas na cor do elemento). Ferrugem = perigo; nunca dourado (dourado e violeta com movimento são só das skins).
const MAX_ANEIS_ELITE = 24;
function aneisElite(lista: [Inimigo, GeoIni][]) {
  // um traço só para todos os anéis e outro para todas as marcas (por transparência): 3 traços por elite viravam 15+
  // operações de desenho por quadro na horda cheia
  const gi = efeitosReduzidos() ? 0.6 : J.t * 1.6;
  let n = 0;
  ANEIS_SEL.length = 0;
  for (const [e, g] of lista) {
    if (!e.elite || e.chefe || e.mini || g.clip < 1 || e.oculta || e.cavando) continue;
    if (++n > MAX_ANEIS_ELITE) break;
    ANEIS_SEL.push(g);
  }
  if (!n) return;
  lg.strokeStyle = "#b5532e"; // ferrugem escura: não confunde com o contorno de vulnerável (#e06a5a)
  for (let passo = 0; passo < 2; passo++) {
    lg.lineWidth = passo ? 1.3 : 0.8;
    for (let i = 0; i < ANEIS_SEL.length; i++) {
      const a = ANEIS_SEL[i].a;
      if (ANEIS_SEL.findIndex(g => g.a === a) !== i) continue; // cada transparência uma vez
      lg.globalAlpha = (passo ? 0.9 : 0.5) * a;
      lg.beginPath();
      for (const g of ANEIS_SEL) {
        if (g.a !== a) continue;
        const ra = Math.max(6, g.sombraW * 0.62),
          rb = ra * 0.36,
          cy = g.y + g.h * 0.32 - 0.5;
        if (!passo) {
          lg.moveTo(g.x + ra, cy);
          lg.ellipse(g.x, cy, ra, rb, 0, 0, Math.PI * 2);
        } else
          for (let k = 0; k < 2; k++) {
            const a0 = gi + k * Math.PI;
            lg.moveTo(g.x + Math.cos(a0) * ra, cy + Math.sin(a0) * rb);
            lg.ellipse(g.x, cy, ra, rb, 0, a0, a0 + 0.7);
          }
      }
      lg.stroke();
    }
  }
  lg.lineWidth = 1;
  lg.globalAlpha = 1;
}
const ANEIS_SEL: GeoIni[] = [];
export function fimSombrasInimigos() {
  SOMBRAS_EM_LOTE = false;
}
// teto de estados desenhados por quadro (silhueta extra por inimigo afetado)
let estQ = -1,
  estN = 0;
function vezEstado() {
  if (estQ !== quadroGeo) {
    estQ = quadroGeo;
    estN = 0;
  }
  return ++estN <= 40;
}
// elementos que reagem com algum monstro da equipe (refeito a cada meio segundo)
let reacT = -1,
  reacEls = new Set<string>();
function reagePossivel(el: string) {
  if (J.t - reacT > 0.5 || J.t < reacT) {
    reacT = J.t;
    reacEls = new Set();
    const meus = new Set(ativos().map(s => elementoDe(s)));
    for (const k in REAC) {
      const [a, b] = k.split("|");
      if (meus.has(a as Elemento)) reacEls.add(b);
      if (meus.has(b as Elemento)) reacEls.add(a);
    }
  }
  return reacEls.has(el);
}
// marca do elemento que o inimigo carrega: losango com contorno (antes um ponto de 2 px que ninguém via). Pisca quando a
// janela de reação (4 s) está fechando; com contorno claro quando a equipe tem um elemento que reage com ele
function marcaReacao(e: Inimigo, x: number, y: number, perto: boolean) {
  const st = e.status!,
    resta = 4 - (J.t - st.t);
  if (resta <= 0) return;
  if (!perto) {
    lg.fillStyle = COR[st.el];
    lg.fillRect(Math.round(x) - 1, y + 2, 2, 2);
    return;
  }
  if (resta < 0.8 && Math.floor(J.t * 10) % 2) return;
  const cx = Math.round(x),
    cy = y;
  lg.fillStyle = reagePossivel(st.el) ? "#f4f0d8" : "#140c1c";
  lg.fillRect(cx - 1, cy - 3, 2, 6);
  lg.fillRect(cx - 2, cy - 2, 4, 4);
  lg.fillRect(cx - 3, cy - 1, 6, 2);
  lg.fillStyle = COR[st.el];
  lg.fillRect(cx - 1, cy - 2, 2, 4);
  lg.fillRect(cx - 2, cy - 1, 4, 2);
}
export function desenharInimigo(e: Inimigo, ox: number, oy: number, P: Ponto) {
  const g = e._gq === quadroGeo && SOMBRAS_EM_LOTE ? (e._g as GeoIni | null) : geoInimigo(e, ox, oy, P);
  if (!g) return;
  const { x, y, d, pose, q, voa, spr, w, h, sx, sy, rot, rim, clip, virar } = g;
  let { z, dx } = g;
  lg.globalAlpha = g.a;
  if (!SOMBRAS_EM_LOTE) sombraContato(x, y + h * 0.32, g.sombraW * 1.1, rim ? 0.55 : 0.45);
  if (e.surgindo > 0 && !voa && Math.random() < 0.3) particulas(e.x, e.y + 3, "#a89878", 1, 25);
  if (e.cavando) {
    lg.fillStyle = "#6a5038";
    lg.beginPath();
    lg.ellipse(x, y + 3, 5, 2.5, 0, 0, Math.PI * 2);
    lg.fill();
    lg.fillStyle = "#1a1418";
    lg.fillRect(Math.round(x) + 1, Math.round(y) + 1, 1, 1);
    lg.globalAlpha = 1;
    return true;
  }
  lg.globalAlpha = g.a2;
  const img = e.flash > 0 ? branco(spr) : spr;
  if (!SOMBRAS_EM_LOTE && z < 2 && !e.oculta && clip >= 1)
    sombraProjetada(spr, x + dx, y + h * 0.35 + h * (1 - (spr.base || 1)), w, h, virar, e.chefe || e.mini ? 1 : 0.85, e);
  if (e.rx || e.ry) {
    dx += e.rx;
    z -= e.ry * 0.6;
    e.rx *= 0.78;
    e.ry *= 0.78;
    if (Math.abs(e.rx) + Math.abs(e.ry) < 0.05) {
      e.rx = 0;
      e.ry = 0;
    }
  } // tranco do golpe
  e._vis = { spr, x: x + dx, y: y - z + h * 0.35 + h * (1 - (spr.base || 1)), w, h, virar, rot, t: J.t }; // para o brilho noturno, desenhado depois da escuridão
  lg.save();
  lg.translate(x + dx, y - z + h * 0.35 + h * (1 - (spr.base || 1)));
  if (e.caido > 0 && !spr._src) lg.rotate(virar ? -1.4 : 1.4);
  /* só o desenho por código deita girando; a arte pintada girada virava uma mancha achatada */ if (pose === "mania")
    lg.scale(Math.floor(J.t * 5) % 2 ? -1 : 1, 1);
  if (rot) lg.rotate(rot); // gira em volta dos pés: inclina sem deformar
  lg.scale((virar ? -1 : 1) * sx, sy);
  if (clip < 1) {
    lg.globalAlpha *= clip;
    lg.translate(0, (1 - clip) * 3);
  }
  if ((rim || e.vulner > 0) && e.flash <= 0) {
    const a0 = lg.globalAlpha;
    lg.globalAlpha = a0 * 0.6;
    lg.drawImage(silhueta(spr, e.vulner > 0 ? "#e06a5a" : rim!), -w / 2 - 1, -h - 1, w + 2, h + 2); // vulnerável: contorno avermelhado
    lg.globalAlpha = a0;
  } // contorno de leitura
  // levou golpe: brilho branco por cima do corpo (mais leve em chefe, que apanha o tempo todo)
  desenharSprite(spr, -w / 2, -h, w, h);
  if (e.chefe || e.mini) rimLuz(spr, -w / 2, -h, w, h, e);
  // quadro intermediário: no andar, mistura com o próximo passo pela fração do ciclo (animação mais fluida com os mesmos quadros)
  if (QUAL > 0 && !SIM.ativo && g.det > 0 && pose === "anda" && spr._src && !e.eco && !e.estatua) {
    const f = (e.passo || 0) % 1;
    if (f > 0.15) {
      const nx = spriteDe(e, pose, (q + 1) % 4);
      if (nx && nx !== spr) {
        const a0 = lg.globalAlpha;
        lg.globalAlpha = a0 * f * 0.7 * g.det;
        desenharSprite(nx, -w / 2, -h, w, h);
        lg.globalAlpha = a0;
      }
    }
  }
  if (!e.chefe && !e.mini && !e.elite && QUAL > 0 && !SIM.ativo && g.det > 0) {
    const a0 = lg.globalAlpha;
    lg.globalAlpha = a0 * 0.16 * g.det;
    lg.drawImage(silhueta(spr, "#140c1c"), -w / 2, -h, w, h);
    lg.globalAlpha = a0;
  }
  if (img !== spr) {
    const a0 = lg.globalAlpha;
    lg.globalCompositeOperation = "lighter";
    lg.globalAlpha = a0 * (e.chefe || e.mini ? 0.4 : 0.75) * Math.min(1, e.flash / 0.05);
    lg.drawImage(img, -w / 2, -h, w, h);
    lg.globalAlpha = a0;
    lg.globalCompositeOperation = "source-over";
  }
  // estado no corpo: um por vez (congelado > queimando), com teto por quadro para a horda cheia não pesar
  if ((e.congela > 0 || e.dot > 0) && (g.det > 0 || e.chefe || e.mini || e.elite) && vezEstado()) {
    const a0 = lg.globalAlpha;
    if (e.congela > 0) {
      lg.globalAlpha = a0 * 0.45;
      lg.drawImage(silhueta(spr, "#bfe8ff"), -w / 2, -h, w, h);
      lg.globalAlpha = a0 * 0.9;
      lg.fillStyle = "#ffffff";
      lg.fillRect(Math.round(-w * 0.2), Math.round(-h * 0.75), 1, 1); // brilhinhos do gelo
      lg.fillRect(Math.round(w * 0.15), Math.round(-h * 0.45), 1, 1);
    } else {
      // queimando: brilho laranja só da cintura para baixo, pulsando
      lg.save();
      lg.beginPath();
      lg.rect(-w / 2, -h * 0.5, w, h * 0.5);
      lg.clip();
      lg.globalCompositeOperation = "lighter";
      lg.globalAlpha = a0 * (0.25 + 0.15 * Math.sin(J.t * 50 + e.fase));
      lg.drawImage(silhueta(spr, "#ff8a3a"), -w / 2, -h, w, h);
      lg.restore();
      if (QUAL > 0 && Math.random() < 0.06) brasa(e.x + rnd(-w / 3, w / 3), e.y, h * 0.4, rnd(-4, 4), -rnd(10, 20));
    }
    lg.globalAlpha = a0;
  }
  if (e.virouElite > 0) {
    lg.globalAlpha = Math.min(1, e.virouElite * 2) * 0.7;
    lg.globalCompositeOperation = "lighter";
    lg.drawImage(silhueta(spr, "#ffd34a"), -w / 2, -h, w, h);
    lg.globalCompositeOperation = "source-over";
    lg.globalAlpha = 1;
  }
  if (e.chefe && e.ia && e.ia.fase === 2) {
    lg.globalAlpha = 0.18 + 0.12 * Math.sin(J.t * 6);
    lg.globalCompositeOperation = "lighter";
    lg.drawImage(silhueta(spr, COR[e.el] || "#ff5a4a"), -w / 2, -h, w, h);
    lg.globalCompositeOperation = "source-over";
  }
  lg.restore();
  lg.globalAlpha = 1;
  if (e.bebado > 0 && Math.floor(J.t * 4) % 2) {
    lg.fillStyle = "#ffb0c0";
    lg.fillRect(Math.round(x) - 2, Math.round(y - z - h * 0.7), 1, 1);
    lg.fillRect(Math.round(x) + 2, Math.round(y - z - h * 0.75), 1, 1);
  }
  if (e.pavio > 0 && Math.floor(J.t * 12) % 2) {
    lg.globalAlpha = 0.6;
    lg.drawImage(branco(spr), Math.round(x - w / 2), Math.round(y - z - h * 0.65), w, h);
    lg.globalAlpha = 1;
  }
  if (e.marca > 0) {
    const my = y - z - h * 0.35,
      g = J.t * 2.5;
    lg.strokeStyle = "#c070ff";
    lg.lineWidth = 0.9;
    lg.globalAlpha = 0.9;
    for (let i = 0; i < 4; i++) {
      const t0 = (i * Math.PI) / 2 + g;
      lg.beginPath();
      lg.arc(x, my, 5, t0, t0 + 0.7);
      lg.stroke();
    }
    lg.globalAlpha = 1;
  } // mira do Assassino
  if (e.status) marcaReacao(e, x, Math.round(y - z - h * 0.65) - 5, g.det > 0 || !!e.chefe || !!e.mini || !!e.elite);
  if (e.cego > 0 && g.det > 0) {
    // cego: dois pontinhos girando sobre a cabeça
    lg.fillStyle = "#f4f0d8";
    for (let i = 0; i < 2; i++) {
      const a = J.t * 6 + i * Math.PI;
      lg.fillRect(Math.round(x + Math.cos(a) * 4), Math.round(y - z - h * 0.85 + Math.sin(a) * 1.5), 1, 1);
    }
  }
  if ((e.elite || e.mini) && !e.chefe) {
    lg.fillStyle = "#000";
    lg.fillRect(Math.round(x - w / 3), Math.round(y - z - h * 0.7) - 6, Math.round((w * 2) / 3), 2);
    lg.fillStyle = "#e06a5a";
    lg.fillRect(Math.round(x - w / 3), Math.round(y - z - h * 0.7) - 6, Math.round(((w * 2) / 3) * Math.max(0, e.hp / e.max)), 2);
  }
  // detalhes que dependem do quadro: escaravelho rolando a bolinha, faísca da bobina
  if (d.mania === "rola") {
    const bxx = x + (virar ? -1 : 1) * (w * 0.45),
      r = 2;
    lg.fillStyle = "#b8986a";
    lg.beginPath();
    lg.arc(bxx, y + h * 0.25 - z, r, 0, Math.PI * 2);
    lg.fill();
  }
  return true;
}
// ---------------------------------------------------------------- estouro de saque e queda do chefe (só desenho)
const agoraS = () => relogioDesenho();
// morte de elite/mini: a silhueta branca do corpo cresce de 1 para 1,35 em 0,12 s e some (o "pop" do saque)
type Estouro = { x: number; y: number; spr: HTMLCanvasElement; w: number; h: number; base: number; virar: boolean; t0: number };
const ESTOUROS: Estouro[] = [],
  MAX_ESTOUROS = 10,
  T_ESTOURO = 0.12;
function estouroSaque(e: Inimigo) {
  const v = e._vis as { spr: HTMLCanvasElement; w: number; h: number; virar: boolean } | undefined;
  if (SIM.ativo || !v || !v.spr) return;
  if (ESTOUROS.length >= MAX_ESTOUROS) ESTOUROS.shift();
  ESTOUROS.push({ x: e.x, y: e.y, spr: v.spr, w: v.w, h: v.h, base: v.spr.base || 1, virar: v.virar, t0: agoraS() });
}
export function desenharEstouros(ox: number, oy: number) {
  if (SIM.ativo || !ESTOUROS.length) return;
  const agora = agoraS(),
    red = efeitosReduzidos();
  for (let i = ESTOUROS.length - 1; i >= 0; i--) {
    const o = ESTOUROS[i],
      u = (agora - o.t0) / T_ESTOURO;
    if (u >= 1 || u < 0) {
      ESTOUROS.splice(i, 1);
      continue;
    }
    const k = 1 + (red ? 0.15 : 0.35) * u,
      cy = o.y - oy + o.h * 0.35 + o.h * (1 - o.base) - o.h / 2; // cresce a partir do meio do corpo
    lg.save();
    lg.globalAlpha = 0.85 * (1 - u);
    lg.translate(o.x - ox, cy);
    lg.scale((o.virar ? -1 : 1) * k, k);
    lg.drawImage(branco(o.spr), -o.w / 2, -o.h / 2, o.w, o.h);
    lg.restore();
  }
  lg.globalAlpha = 1;
}
// Queda do chefe em 3 tempos (no lugar do clarão branco de tela cheia; a simulação não muda):
// 1) na pausa do golpe final o mundo escurece ~55% e só o chefe aparece, em branco;
// 2) rachaduras finas de luz na cor do elemento se abrem dentro do corpo por 0,6 s, com o desenho tremendo;
// 3) uma onda se expande a 260 px/s; cada cadáver da horda só cai quando a onda passa, e a onda empurra a grama.
// Tudo no relógio do desenho: para em pausa, baú e cartas, e continua de onde estava ao voltar.
type Queda = {
  x: number;
  y: number;
  cor: string;
  t0: number;
  spr: HTMLCanvasElement | null;
  w: number;
  h: number;
  base: number;
  virar: boolean;
  raios: { a: number; l: number; j: number[] }[];
  cad: Cadaver | null;
  rajR: number;
};
let QUEDA: Queda | null = null,
  /** cadáver do chefe guardado antes de a horda morrer: a fila de cadáveres não pode descartá-lo */
  CAD_CHEFE: Cadaver | null = null,
  RACHAS: HTMLCanvasElement | null = null;
const Q_BRANCO = 0.25,
  Q_RACHA = 0.6,
  Q_ONDA = 260;
// fila de cadáveres cheia: no robô sai o mais antigo (como sempre); com desenho, nunca o do chefe nem os que esperam a onda,
// e na queda do chefe cabem mais (a horda inteira cai na onda)
function abrirVagaCadaver() {
  const L = J.cadaveres;
  if (SIM.ativo) {
    if (L.length > 60) L.shift();
    return;
  }
  if (L.length <= (J.fim ? 160 : 60)) return;
  const i = L.findIndex(c => c !== CAD_CHEFE && c !== (QUEDA && QUEDA.cad) && c.onda == null);
  L.splice(i >= 0 ? i : 0, 1);
}
/** chamado no começo de vencerChefe, antes de a horda morrer: guarda o cadáver do chefe (o último da fila) */
export function prepararQuedaChefe(e: Inimigo) {
  if (SIM.ativo || !J) return;
  const L = J.cadaveres || [];
  CAD_CHEFE = null;
  for (let i = L.length - 1; i >= 0; i--)
    if (L[i].x === e.x && L[i].y === e.y && L[i].t === 0) {
      CAD_CHEFE = L[i];
      break;
    }
}
export function iniciarQuedaChefe(e: Inimigo) {
  if (SIM.ativo || !J) return false;
  const t0 = relogioDesenho(),
    v = e._vis as { spr: HTMLCanvasElement; w: number; h: number; virar: boolean } | undefined,
    cad = CAD_CHEFE,
    inicioOnda = t0 + Q_BRANCO + Q_RACHA,
    n = 5 + Math.floor(Math.random() * 3),
    h = v ? v.h : e.tam! * 1.8;
  CAD_CHEFE = null;
  const raios: Queda["raios"] = [];
  for (let i = 0; i < n; i++)
    raios.push({
      a: (i / n) * Math.PI * 2 + rnd(-0.35, 0.35),
      l: rnd(0.35, 0.6),
      j: [0, 0, 0, 0, 0].map(() => rnd(-0.55, 0.55))
    });
  QUEDA = {
    x: e.x,
    y: e.y,
    cor: COR[e.el] || "#ffffff",
    t0,
    spr: v ? v.spr : null,
    w: v ? v.w : 0,
    h,
    base: v && v.spr ? v.spr.base || 1 : 1,
    virar: v ? v.virar : false,
    raios,
    cad,
    rajR: 0
  };
  // o relógio dos cadáveres anda no tempo do jogo (parado na pausa, lento depois): a vida deles cresce o bastante para a
  // queda atrasada caber inteira. Só desenho: a lista de cadáveres não entra na simulação.
  for (const c of J.cadaveres) {
    if ((c.t > 0 && c !== cad) || c.onda != null) continue;
    const d = c === cad ? 0 : Math.hypot(c.x - e.x, c.y - e.y);
    c.dur = c.max;
    c.onda = inicioOnda + d / Q_ONDA;
    c.max += c.onda - t0 + 0.5;
  }
  return true;
}
// desenha pela arte original quando o quadro guarda de onde veio (nítido na tela grande); senão, o próprio quadro
function desenharNitido(g: CanvasRenderingContext2D, spr: HTMLCanvasElement, X: number, Y: number, W: number, H: number) {
  const o = spr._src;
  if (o && o.dest) g.drawImage(o.img, o.sx, o.sy, o.sw, o.sh, X + o.dest[0] * W, Y + o.dest[1] * H, o.dest[2] * W, o.dest[3] * H);
  else g.drawImage(spr, X, Y, W, H);
}
// tempos 1 e 2, desenhados na tela (ctx) depois do brilho: o escuro abafa também os clarões de luz, e o chefe fica por cima.
// g = contexto da tela; k = pixels da tela por pixel do mundo. Função isolada para a junção com o novo bloom.
export function desenharQuedaTela(g: CanvasRenderingContext2D, ox: number, oy: number, kMundo: number) {
  const Qd = QUEDA;
  if (!Qd || SIM.ativo) return;
  const t = relogioDesenho() - Qd.t0,
    fimRacha = Q_BRANCO + Q_RACHA,
    tOnda = t - fimRacha,
    red = efeitosReduzidos();
  const esc = (red ? 0.3 : 0.55) * (tOnda < 0 ? Math.min(1, t / 0.05) : Math.max(0, 1 - tOnda / 0.5));
  if (esc <= 0) return;
  g.save();
  // a tela chega com a escala do aparelho (dpr 2 no celular): trabalha em pixels reais para o chefe e as rachaduras
  // saírem nítidos, convertendo posição e tamanho pela mesma matriz que a tela já tinha
  const m = g.getTransform(),
    k = kMundo * m.a,
    dx0 = m.e,
    dy0 = m.f;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = esc;
  g.fillStyle = "#05030a";
  g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  g.globalAlpha = 1;
  if (tOnda < 0 && Qd.spr) {
    const racha = t > Q_BRANCO,
      kR = racha ? Math.min(1, (t - Q_BRANCO) / 0.3) : 0,
      tre = racha && !red ? Math.sin(t * 95) * 1.1 * (0.4 + 0.6 * kR) : 0,
      W = Math.max(1, Math.round(Qd.w * k)),
      H = Math.max(1, Math.round(Qd.h * k)),
      X = Math.round(dx0 + (Qd.x - ox + tre) * k - W / 2),
      Y = Math.round(dy0 + (Qd.y - oy + Qd.h * 0.35 + Qd.h * (1 - Qd.base)) * k - H);
    g.imageSmoothingEnabled = true;
    g.translate(X + W / 2, 0);
    g.scale(Qd.virar ? -1 : 1, 1);
    g.translate(-W / 2, 0);
    if (racha) desenharNitido(g, Qd.spr, 0, Y, W, H);
    g.globalAlpha = racha ? Math.max(0, 1 - (t - Q_BRANCO) / Q_RACHA) : 1; // branco na pausa, a cor volta rachando
    g.drawImage(branco(Qd.spr), 0, Y, W, H);
    g.globalAlpha = 1;
    // rachaduras: linhas quebradas desenhadas num quadro do tamanho do chefe e recortadas pela silhueta dele
    if (racha) {
      if (!RACHAS) RACHAS = document.createElement("canvas");
      const c = RACHAS;
      if (c.width !== W || c.height !== H) {
        c.width = W;
        c.height = H;
      }
      const r = c.getContext("2d")!;
      r.globalCompositeOperation = "source-over";
      r.clearRect(0, 0, W, H);
      r.lineCap = "round";
      r.lineJoin = "round";
      const cx = W / 2,
        cy = H * 0.55;
      for (const [lw, al, cor] of (QUAL > 0
        ? [
            [Math.max(1.5, k * 0.9), 0.45, Qd.cor],
            [Math.max(0.8, k * 0.35), 1, "#ffffff"]
          ]
        : [[Math.max(1, k * 0.5), 1, Qd.cor]]) as [number, number, string][]) {
        r.strokeStyle = cor;
        r.lineWidth = lw;
        r.globalAlpha = al;
        r.beginPath();
        for (const rr of Qd.raios) {
          let px = cx,
            py = cy;
          r.moveTo(px, py);
          const seg = (rr.l * H * kR) / rr.j.length;
          for (const j of rr.j) {
            px += Math.cos(rr.a + j) * seg;
            py += Math.sin(rr.a + j) * seg;
            r.lineTo(px, py);
          }
        }
        r.stroke();
      }
      r.globalAlpha = 1;
      r.globalCompositeOperation = "destination-in";
      desenharNitido(r, Qd.spr, 0, 0, W, H);
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.7 + 0.3 * Math.sin(t * 40);
      g.drawImage(c, 0, Y);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
    }
  }
  g.restore();
}
// tempo 3 no mundo: a onda (anel fino na cor do elemento) e a rajada que empurra a grama
export function desenharQuedaChefe(ox: number, oy: number) {
  const Qd = QUEDA;
  if (!Qd || SIM.ativo) return;
  const t = relogioDesenho() - Qd.t0,
    tOnda = t - Q_BRANCO - Q_RACHA,
    rOnda = tOnda * Q_ONDA,
    rMax = Math.hypot(VW, VH) + 40,
    red = efeitosReduzidos();
  if (!J || t < 0 || rOnda > rMax) {
    QUEDA = null;
    return;
  }
  if (tOnda < 0) return;
  const x = Qd.x - ox,
    yc = Qd.y - oy,
    a = Math.max(0, 1 - rOnda / rMax);
  lg.globalCompositeOperation = "lighter";
  lg.strokeStyle = Qd.cor;
  lg.globalAlpha = 0.45 * a;
  lg.lineWidth = red ? 1 : 2.4;
  lg.beginPath();
  lg.arc(x, yc, rOnda, 0, Math.PI * 2);
  lg.stroke();
  if (QUAL > 0) {
    lg.strokeStyle = "#ffffff";
    lg.globalAlpha = 0.6 * a;
    lg.lineWidth = 0.7;
    lg.stroke();
  }
  lg.globalCompositeOperation = "source-over";
  lg.globalAlpha = 1;
  lg.lineWidth = 1;
  // a frente da onda empurra a grama e os objetos leves (um anel de rajadas a cada 36 px; no máximo um por quadro)
  if (Qd.rajR < rOnda && Qd.rajR < 420) {
    Qd.rajR += 36;
    const n = Math.min(16, Math.max(8, Math.round((Qd.rajR * Math.PI * 2) / 48)));
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2;
      rajada(Qd.x + Math.cos(ang) * Qd.rajR, Qd.y + Math.sin(ang) * Qd.rajR, 26, red ? 0.3 : 0.6);
    }
  }
}
// brilho noturno dos cadáveres (como o dos inimigos vivos em 09b_chefes): nos mapas escuros a queda da horda some no preto
const CAD_VIS: { spr: HTMLCanvasElement; x: number; y: number; w: number; h: number; flip: boolean; a: number }[] = [];
export function desenharBrilhoCadaveres() {
  if (SIM.ativo || QUAL === 0 || !CAD_VIS.length) {
    CAD_VIS.length = 0;
    return;
  }
  const L = (UNIV[R.universo] || {}).luz;
  if ((L && L.noite) || J.escuro > 0.05) {
    lg.globalCompositeOperation = "lighter";
    for (const v of CAD_VIS) {
      lg.save();
      lg.translate(v.x, v.y);
      if (v.flip) lg.scale(-1, 1);
      // como o inimigo vivo (desenharBrilhoInimigos): um pouco da própria arte, não branco (0,22 de branco o deixava mais
      // aceso que os vivos e lavado de lilás, sem a tinta)
      lg.globalAlpha = 0.1 * v.a;
      lg.drawImage(baseHi(v.spr), -v.w / 2, -v.h, v.w, v.h);
      lg.restore();
    }
    lg.globalCompositeOperation = "source-over";
    lg.globalAlpha = 1;
  }
  CAD_VIS.length = 0;
}
function visCadaver(spr: HTMLCanvasElement, x: number, y: number, w: number, h: number, flip: boolean, a: number) {
  if (!SIM.ativo && QUAL > 0 && CAD_VIS.length < 40 && a > 0.05) CAD_VIS.push({ spr, x, y, w, h, flip, a });
}
export function desenharCadaveres(ox: number, oy: number) {
  if (!J.cadaveres) return;
  const agora = agoraS(),
    fimRacha = QUEDA ? QUEDA.t0 + Q_BRANCO + Q_RACHA : 0;
  for (const c of J.cadaveres) {
    if (QUEDA && c === QUEDA.cad && agora < fimRacha) continue; // o chefe em branco e rachando é desenhado por cima do escuro
    // queda do chefe: cada cadáver da horda fica de pé até a onda passar por ele (relógio real, só desenho)
    const q = c.onda == null ? c.t / c.max : agora < c.onda ? 0 : Math.min(1, (agora - c.onda) / (c.dur || 0.5)),
      x = c.x - ox,
      y = c.y - oy;
    if (q >= 1) continue;
    if (c.onda != null && agora < c.onda && c.spr) {
      // a onda ainda não chegou: fica de pé na pose de dor, no mesmo lugar do corpo vivo
      const w = c.spr.width * c.esc,
        h = c.spr.height * c.esc;
      const py = Math.round(y + h * 0.35 + h * (1 - (c.spr.base || 1)));
      lg.save();
      lg.translate(Math.round(x), py);
      if (c.flip) lg.scale(-1, 1);
      lg.drawImage(c.spr, -w / 2, -h, w, h);
      lg.restore();
      visCadaver(c.spr, Math.round(x), py, w, h, c.flip, 1);
      continue;
    }
    if (c.foto) {
      const n = c.foto.chefe || c.foto.mini ? 6 : 4,
        s = arteCriatura(c.foto, "morte", Math.min(n - 1, Math.floor(q * n)));
      if (s) {
        const w = s.width * c.esc,
          h = s.height * c.esc;
        lg.save();
        lg.translate(Math.round(x), Math.round(y + h * 0.35 + h * 0.15));
        if (c.flip) lg.scale(-1, 1);
        const a = q > 0.85 ? (1 - q) / 0.15 : 1;
        lg.globalAlpha = a;
        lg.drawImage(s, -w / 2, -h, w, h);
        lg.restore();
        lg.globalAlpha = 1;
        visCadaver(s, Math.round(x), Math.round(y + h * 0.35 + h * 0.15), w, h, c.flip, a);
        continue;
      }
    }
    const w = c.spr.width * c.esc,
      h = c.spr.height * c.esc;
    lg.save();
    lg.translate(Math.round(x), Math.round(y + h * 0.35));
    if (c.flip) lg.scale(-1, 1);
    let a = 1 - q,
      sx = 1,
      sy = 1,
      rot = 0,
      dy = 0;
    switch (c.estilo) {
      case "desmancha":
        sy = 1 - q;
        a = 1;
        break;
      case "derrete":
        sy = Math.max(0.1, 1 - q * 1.4);
        sx = 1 + q * 0.8;
        break;
      case "evapora":
        dy = -q * 12;
        a = 1 - q;
        break;
      case "cai":
        rot = Math.min(1, q * 3) * 1.45;
        a = q < 0.6 ? 1 : (1 - q) * 2.5;
        break;
      case "puff":
      case "estoura":
        sx = sy = 1 + q * 0.6;
        a = 1 - q;
        break;
      case "estilhaca":
      case "desmonta":
        a = q < 0.15 ? 1 : 0;
        break;
      case "chama":
        a = 1 - q;
        sy = 1 - q * 0.5;
        break;
      case "penas":
      case "folhas":
      case "sapo":
        a = 1 - q * 2;
        break;
    }
    lg.rotate(rot);
    lg.globalAlpha = Math.max(0, a);
    lg.translate(0, dy);
    lg.drawImage(
      c.estilo === "chama" ? silhueta(c.spr, "#ff8a3d") : c.estilo === "evapora" ? silhueta(c.spr, "#e8e0ff") : c.spr,
      (-w / 2) * sx,
      -h * sy,
      w * sx,
      h * sy
    );
    lg.restore();
  }
  lg.globalAlpha = 1;
  if (J.sapos)
    for (const s of J.sapos) {
      const h = Math.max(0, Math.sin(s.f * 6)) * 3;
      lg.fillStyle = "#4f9a3c";
      lg.fillRect(Math.round(s.x - ox) - 1, Math.round(s.y - oy - h) - 1, 3, 2);
      lg.fillStyle = "#1a1418";
      lg.fillRect(Math.round(s.x - ox), Math.round(s.y - oy - h) - 2, 1, 1);
    }
}
export function desenharFalas(ox: number, oy: number) {
  if (!J.falas) return;
  ctx.textAlign = "center";
  ctx.font = `800 12px ${FONTE_TEXTO}`;
  // balão redondo com ponta e filete na cor da fala (antes um retângulo cru): lê como fala, não como número de dano
  for (const f of J.falas) {
    const e = f.e,
      x = (e.x - ox) * S,
      y = (e.y - oy - (e.tam || 10) * 1.1 - (1.6 - f.vida) * 6) * S,
      w = ctx.measureText(f.txt).width + 14;
    const al = Math.min(1, f.vida * 2);
    ctx.globalAlpha = al;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x - w / 2, y - 13, w, 18, 9);
    else ctx.rect(x - w / 2, y - 13, w, 18);
    ctx.fillStyle = "rgba(18,14,26,.88)";
    ctx.fill();
    ctx.globalAlpha = al * 0.55;
    ctx.strokeStyle = f.cor;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.globalAlpha = al;
    ctx.fillStyle = "rgba(18,14,26,.88)";
    ctx.beginPath();
    ctx.moveTo(x - 4, y + 4.5);
    ctx.lineTo(x, y + 9);
    ctx.lineTo(x + 4, y + 4.5);
    ctx.fill();
    ctx.fillStyle = f.cor;
    ctx.fillText(f.txt, x, y);
  }
  ctx.globalAlpha = 1;
}
