// Elementar · desenho de cada quadro, herói e HUD
import "./09c_golpes.js"; // ordem de carga: o módulo anterior primeiro (docs/ARQUITETURA.md)
import {
  $,
  ativos,
  branco,
  COR,
  ctx,
  cv,
  elementoDe,
  est,
  FONTE_NUM,
  FONTE_TEXTO,
  H,
  hexRgb,
  J,
  lg,
  LINHA,
  lo,
  MAPA_SEG,
  META,
  NIV,
  nomeForma,
  passoRelogioDesenho,
  pausado,
  Q,
  R,
  ramoAtual,
  relogioDesenho,
  rnd,
  S,
  semente,
  SIM,
  SIN,
  som,
  spriteLinha,
  spriteOvo,
  spriteSelo,
  tom,
  VH,
  VW,
  W
} from "./01_nucleo.js";
import { anel, cadeiaReacao, reacoesNaCadeia, efeitosReduzidos, itemUsavelAgora, particulas, sombraContato, texto } from "./02_combate.js";
import { abrirEquipe, CINE, desenharMoedasBaus, setaFora, tipoCombinado } from "./03_progressao.js";
import { desenharSolo, pontos } from "./04_ambiente.js";
import { arteMonstro, artesQue, MANIFESTO, movSelo, preCarregar, quadroAnimSelo, rarArte } from "./05_arte.js";
import { QUAL, toque } from "./06_loop.js";
import { bolhaCor } from "./07_cenario.js";
import {
  desenharCenaAr,
  desenharCenaBrilho,
  desenharCenaChao,
  desenharCenaLuz,
  desenharCenaObjetos,
  desenharDetalhesChao,
  desenharNuvens,
  silhueta
} from "./07b_cenario_desenho.js";
import { ALVO_ARTE, chaoArte, desenharCamadaArte, desenharSprite, spriteUI } from "./07c_cenario_arte.js";
import { desenharAbertura, desenharEstrutura, desenharFauna, desenharQuedasAbismo } from "./07d_estrutura.js";
import { desenharAvisos } from "./08_horda.js";
import {
  desenharArmadilha,
  desenharCria,
  desenharEspirito,
  desenharParticula,
  desenharProjetil,
  desenharVfx,
  desenharZona
} from "./08b_efeitos.js";
import { desenharAltar } from "./08c_eventos.js";
import { desenharConquista } from "./08e_conquistas.js";
import { contornoHeroi, desenharLenda, LENDA, luzPesHeroi } from "./08f_lendas.js";
import {
  bloomDasLuzes,
  desenharLuzAmbiente,
  desenharMapaLuz,
  luzFlash,
  nivelEscuro,
  rimLuz,
  sombraProjetada,
  variacaoChao
} from "./08g_luz.js";
import { desenharMarcasChao, desenharVivoAr, desenharVivoLuz, pisoRelevo } from "./08l_cenario_vivo.js";
import {
  desenharBrilhoCadaveres,
  desenharCadaveres,
  desenharEstouros,
  desenharFalas,
  desenharInimigo,
  desenharQuedaChefe,
  desenharQuedaTela,
  fimSombrasInimigos,
  sombrasInimigos
} from "./09_criaturas.js";
import {
  desenharBala,
  desenharBarraChefe,
  desenharBrilhoInimigos,
  desenharEscuridao,
  desenharGolpesLuz,
  desenharPerigos,
  desenharQuedas
} from "./09b_chefes.js";
// ================================================================ desenho
export let chao = null;
/** o canvas aceita filtro? (Safari antigo não: lá o herói pisca pela transparência). Lido uma vez: atribuir lg.filter cria a propriedade */
const TEM_FILTRO = typeof CanvasRenderingContext2D !== "undefined" && "filter" in CanvasRenderingContext2D.prototype;
export function gerarChao(u: Universo) {
  if (chaoArte(u)) return;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!,
    r = semente(u.id),
    base = COR[u.elemento];
  g.fillStyle = tom(base, 0.26);
  g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = r() < 0.5 ? tom(base, 0.33) : tom(base, 0.2);
    g.fillRect(Math.floor(r() * 64), Math.floor(r() * 64), 1 + Math.floor(r() * 2), 1);
  }
  for (let i = 0; i < 5; i++) {
    g.fillStyle = tom(base, 0.45);
    const x = Math.floor(r() * 60),
      y = Math.floor(r() * 60);
    g.fillRect(x, y, 3, 2);
    g.fillStyle = tom(base, 0.15);
    g.fillRect(x, y + 2, 3, 1);
  }
  chao = { cv: c, u };
}
/** valor mínimo do cristal e a cor dele */
export const CORES_GEMA: [number, string][] = [
  [0, "#6ab0ff"],
  [3, "#5fe08a"],
  [8, "#c07cff"],
  [20, "#ffd34a"]
];
export function corGema(v: number) {
  let c = CORES_GEMA[0][1];
  for (const [m, k] of CORES_GEMA) if (v >= m) c = k;
  return c;
}
export function desenharColunaNivel(ox: number, oy: number) {
  const c = J.colunaNivel;
  if (!c) return;
  c.t += 1 / 60;
  if (c.t > 0.9) {
    J.colunaNivel = null;
    return;
  }
  const P = J.jogador,
    x = P.x - ox,
    y = P.y - oy,
    a = Math.sin((c.t / 0.9) * Math.PI),
    w = 10 + c.t * 16;
  lg.globalCompositeOperation = "lighter";
  const g = lg.createLinearGradient(0, y - 160, 0, y);
  g.addColorStop(0, "rgba(255,230,140,0)");
  g.addColorStop(1, `rgba(255,230,140,${0.55 * a})`);
  lg.fillStyle = g;
  lg.fillRect(x - w / 2, y - 160, w, 160);
  lg.globalAlpha = 0.4 * a;
  lg.drawImage(bolhaCor(J.cena, "#ffe080"), x - 30, y - 30, 60, 60);
  lg.globalAlpha = 1;
  lg.globalCompositeOperation = "source-over";
}
// multidão: com mais de 110 inimigos vivos, cada inimigo comum é desenhado com uma imagem só (sem o quadro intermediário do passo e sem
// o véu escuro de 16%, que ninguém distingue no meio da horda). Corta até dois terços das cópias de imagem nos momentos mais pesados
export let MULTIDAO = false;
export function desenhar(dt: number) {
  if (!pausado && !CINE.ativa) passoRelogioDesenho(dt);
  MULTIDAO = J.inimigos.length > 110;
  const P = J.jogador;
  J.shake *= Math.pow(0.86, Math.min(4, (dt || 1 / 60) * 60)); // por tempo, não por quadro: igual em 60 e 120 Hz
  const tq = performance.now() / 1000,
    sx = J.shake * (Math.sin(tq * 53) * 0.35 + Math.sin(tq * 29 + 1.3) * 0.25),
    sy = J.shake * (Math.sin(tq * 47 + 0.7) * 0.35 + Math.sin(tq * 23 + 2.1) * 0.25);
  // câmera com precisão menor que 1 pixel do mundo: as posições continuam inteiras (ox, oy), e a sobra desloca a tela inteira.
  // Assim a rolagem é contínua em vez de andar em saltos de um pixel do mundo (3 a 4 pixels da tela).
  // câmera suave: segue o herói com um leve atraso e se adianta um pouco para onde ele anda (vê mais do que vem pela frente)
  {
    const k = 1 - Math.exp(-(dt || 1 / 60) * 7),
      lx = P.x + (J.pvx || 0) * 0.16,
      ly = P.y + (J.pvy || 0) * 0.16;
    if (J.camX == null || Math.abs(J.camX - P.x) > VW) {
      J.camX = P.x;
      J.camY = P.y;
    }
    J.camX += (lx - J.camX) * k;
    J.camY += (ly - J.camY) * k;
  }
  const cx0 = J.camX - VW / 2 + sx,
    cy0 = J.camY - VH / 2 + sy,
    ox = Math.round(cx0),
    oy = Math.round(cy0);
  if (Q > 1 && !SIM.ativo) lg.setTransform(Q, 0, 0, Q, (ox - cx0) * Q, (oy - cy0) * Q);
  else lg.setTransform(Q, 0, 0, Q, 0, 0);
  lg.imageSmoothingEnabled = !!chao.suave;
  lg.imageSmoothingQuality = "high";
  // piso como padrão repetido: a amostragem dá a volta na borda, então não sobra linha de emenda entre um bloco e outro
  const TC = chao.tam || chao.cv.width,
    px = ((ox % TC) + TC) % TC,
    py = ((oy % TC) + TC) % TC,
    kc = TC / chao.cv.width;
  const cvPiso = pisoRelevo(chao.cv); // piso com relevo assado (08l_cenario_vivo), ou o original enquanto não fica pronto
  if (!chao.pat || chao.patCv !== cvPiso) {
    chao.pat = lg.createPattern(cvPiso, "repeat");
    chao.patCv = cvPiso;
  }
  lg.save();
  lg.translate(-px, -py);
  lg.scale(kc, kc);
  lg.fillStyle = chao.pat;
  lg.fillRect(0, 0, (VW + TC) / kc, (VH + TC) / kc);
  lg.restore();
  variacaoChao(ox, oy); // manchas largas que escondem a repetição do piso (08g_luz)
  lg.imageSmoothingEnabled = false;
  lg.imageSmoothingQuality = "low"; // "high" só no piso; o resto do quadro em "low" (mesma imagem, bem mais leve)
  desenharDetalhesChao(ox, oy);
  desenharEstrutura(ox, oy);
  desenharSolo(ox, oy);
  desenharFauna(ox, oy, "agua");
  desenharCenaChao(ox, oy);
  desenharMarcasChao(ox, oy); // queimado, raio, geada e poças dos golpes (08l_cenario_vivo), por cima das lajes e mosaicos
  desenharFauna(ox, oy, "chao");
  desenharPerigos(ox, oy);
  desenharVfx(ox, oy, "chao");
  desenharCadaveres(ox, oy);
  desenharQuedasAbismo(ox, oy);
  const sombra = (x: number, y: number, w: number) => sombraContato(x, y + 0.5, w * 1.2, 0.55);
  // zonas no chão
  for (const z of J.zonas) if (z.tipo !== "espirito") desenharZona(z, ox, oy);
  for (const a of J.armadilhas) desenharArmadilha(a, ox, oy);
  // ovos e filhotes
  for (const o of J.ovosMapa) {
    const s = spriteOvo(LINHA[o.id].elemento, o.rar),
      b = Math.round(Math.sin(J.t * 5 + o.x) * 1.5);
    sombra(o.x - ox, o.y - oy + 6, 8);
    if (o.rar !== "comum") {
      const lend = o.rar === "lendario",
        epi = o.rar === "epico",
        cor = lend ? "#ffd34a" : epi ? "#c48aff" : "#8ab8ff",
        alt = lend ? 130 : epi ? 100 : 75,
        pul = 0.5 + 0.5 * Math.sin(J.t * 4 + o.x),
        X = o.x - ox,
        Y = o.y - oy;
      lg.globalCompositeOperation = "lighter";
      const gr = lg.createLinearGradient(0, Y - alt, 0, Y);
      gr.addColorStop(0, "rgba(255,255,255,0)");
      gr.addColorStop(1, lend ? `rgba(255,211,74,${0.38 + 0.2 * pul})` : `rgba(138,184,255,${0.3 + 0.15 * pul})`);
      lg.fillStyle = gr;
      lg.fillRect(X - (lend ? 5 : 3.5), Y - alt, lend ? 10 : 7, alt); // coluna de luz
      lg.globalAlpha = 0.3 + 0.2 * pul;
      lg.drawImage(bolhaCor(J.cena, cor), X - (lend ? 18 : 13), Y - (lend ? 18 : 13), lend ? 36 : 26, lend ? 36 : 26);
      lg.globalAlpha = 1;
      if (Math.floor(J.t * 8 + o.x) % 5 === 0) {
        lg.fillStyle = "#ffffff";
        lg.fillRect(Math.round(X + rnd(-7, 7)), Math.round(Y - rnd(4, alt * 0.6)), 1, 1);
      } // faíscas subindo
      lg.globalCompositeOperation = "source-over";
      if (lend) setaFora(X, Y, cor);
    }
    lg.drawImage(s, o.x - ox - 5, o.y - oy - 6 + b, 10, 12);
  }
  if (J.ovoAnc) {
    const o = J.ovoAnc,
      x = o.x - ox,
      y = o.y - oy,
      sp = spriteOvo(o.el, "lendario"),
      pul = 0.5 + 0.5 * Math.sin(J.t * 4);
    lg.globalCompositeOperation = "lighter";
    lg.globalAlpha = 0.2 + 0.2 * pul;
    lg.fillStyle = COR[o.el];
    lg.fillRect(Math.round(x - 3), Math.round(y - 70), 6, 70);
    lg.beginPath();
    lg.arc(x, y, 14 + 3 * pul, 0, Math.PI * 2);
    lg.fill();
    lg.globalAlpha = 1;
    lg.globalCompositeOperation = "source-over";
    sombra(x, y + 9, 11);
    lg.drawImage(sp, x - 10, y - 18, 20, 24);
    if (x < 6 || y < 6 || x > VW - 6 || y > VH - 6) {
      const cx = VW / 2,
        cy = VH / 2,
        ang = Math.atan2(y - cy, x - cx),
        m = Math.min((VW / 2 - 10) / Math.abs(Math.cos(ang) || 1e-6), (VH / 2 - 10) / Math.abs(Math.sin(ang) || 1e-6));
      const ax = cx + Math.cos(ang) * m,
        ay = cy + Math.sin(ang) * m;
      lg.fillStyle = COR[o.el];
      lg.beginPath();
      lg.moveTo(ax + Math.cos(ang) * 6, ay + Math.sin(ang) * 6);
      lg.lineTo(ax + Math.cos(ang + 2.5) * 5, ay + Math.sin(ang + 2.5) * 5);
      lg.lineTo(ax + Math.cos(ang - 2.5) * 5, ay + Math.sin(ang - 2.5) * 5);
      lg.fill();
    }
  }
  for (const f of J.selvagens) {
    if (f.selando) continue;
    const s = spriteLinha(f.id, f.rar);
    sombra(f.x - ox, f.y - oy + 5, 8);
    lg.drawImage(
      s,
      Math.round(f.x - ox - s.width / 2),
      Math.round(f.y - oy - s.height / 2) + Math.round(Math.abs(Math.sin(J.t * 10)) * -2)
    );
    lg.fillStyle = "#fff3c4";
    if (Math.floor(J.t * 4) % 2) lg.fillRect(Math.round(f.x - ox), Math.round(f.y - oy - s.height / 2) - 4, 1, 2);
  }
  desenharMoedasBaus(ox, oy);
  // ímã no chão: ferradura vermelha com pontas de prata, brilho dourado pulsando e coluna de luz (dá para ver de longe)
  if (J.imas)
    for (const m of J.imas) {
      const x = m.x - ox,
        y = m.y - oy + Math.sin(J.t * 4 + m.x) * 1.2;
      if (x < -20 || y < -40 || x > VW + 20 || y > VH + 20) continue;
      const pul = 0.5 + 0.5 * Math.sin(J.t * 5 + m.x);
      sombraContato(x, y + 6, 10, 0.45);
      lg.globalCompositeOperation = "lighter";
      lg.globalAlpha = 0.3 + 0.25 * pul;
      lg.drawImage(bolhaCor(J.cena!, "#ffd34a"), x - 12, y - 12, 24, 24);
      lg.globalAlpha = 0.25 + 0.15 * pul;
      lg.fillStyle = "#ffd34a";
      lg.fillRect(Math.round(x) - 2, Math.round(y) - 60, 4, 56);
      lg.globalAlpha = 1;
      lg.globalCompositeOperation = "source-over";
      lg.lineCap = "butt";
      lg.strokeStyle = "#5a0e14";
      lg.lineWidth = 3.6;
      lg.beginPath();
      lg.arc(x, y - 1, 4, 0, Math.PI);
      lg.stroke();
      lg.strokeStyle = "#e0343e";
      lg.lineWidth = 2.4;
      lg.beginPath();
      lg.arc(x, y - 1, 4, 0, Math.PI);
      lg.stroke();
      lg.fillStyle = "#e8eef4";
      lg.fillRect(Math.round(x - 5.2), Math.round(y - 5), 2.4, 3);
      lg.fillRect(Math.round(x + 2.8), Math.round(y - 5), 2.4, 3);
      lg.lineWidth = 1;
    }
  // gemas de XP: cristal pequeno (losango) com face clara e brilho piscando
  // cristais com a cor do valor (azul, verde, roxo, dourado, como em Vampire Survivors) e um brilho aditivo que pulsa
  lg.globalCompositeOperation = "lighter";
  for (const g of J.gemas) {
    const x = g.x - ox,
      y = g.y - oy - alturaArco(g);
    if (x < -6 || y < -6 || x > VW + 6 || y > VH + 6) continue;
    const c = corGema(g.v);
    lg.globalAlpha = 0.35 + 0.15 * Math.sin(J.t * 6 + g.x);
    lg.drawImage(bolhaCor(J.cena, c), x - 5, y - 5, 10, 10);
    if (g.voa) {
      lg.globalAlpha = 0.5;
      lg.strokeStyle = c;
      lg.lineWidth = 1;
      lg.beginPath();
      lg.moveTo(x, y);
      lg.lineTo(x - (J.jogador.x - g.x) * 0.12, y - (J.jogador.y - g.y) * 0.12);
      lg.stroke();
    }
  } // rastro ao voar
  lg.globalAlpha = 1;
  lg.globalCompositeOperation = "source-over";
  for (const g of J.gemas) {
    const x = g.x - ox,
      y = g.y - oy + Math.sin(J.t * 4 + g.x) * 0.4 - alturaArco(g);
    if (x < -4 || y < -4 || x > VW + 4 || y > VH + 4) continue;
    const t = g.v > 10 ? 2.4 : g.v > 4 ? 2 : 1.5;
    g.cor = corGema(g.v);
    lg.fillStyle = tom(g.cor, 0.6);
    lg.beginPath();
    lg.moveTo(x, y - t * 1.3);
    lg.lineTo(x + t, y);
    lg.lineTo(x, y + t * 1.3);
    lg.lineTo(x - t, y);
    lg.closePath();
    lg.fill();
    lg.fillStyle = g.cor;
    lg.beginPath();
    lg.moveTo(x, y - t * 1.3);
    lg.lineTo(x + t * 0.75, y - t * 0.1);
    lg.lineTo(x, y + t * 0.9);
    lg.lineTo(x - t * 0.75, y - t * 0.1);
    lg.closePath();
    lg.fill();
    lg.fillStyle = "#ffffff";
    lg.globalAlpha = 0.85;
    lg.beginPath();
    lg.moveTo(x, y - t * 1.2);
    lg.lineTo(x + t * 0.35, y - t * 0.35);
    lg.lineTo(x, y - t * 0.1);
    lg.lineTo(x - t * 0.4, y - t * 0.4);
    lg.closePath();
    lg.fill();
    lg.globalAlpha = 1;
  }
  // totens entram na fila de profundidade junto com o resto (abaixo)
  // profundidade (2,5D): marcos, objetos, inimigos, equipe, Invocador e Lenda desenhados do fundo para a frente pelo pé
  desenharAltar(ox, oy);
  const fila: { y: number; f: () => unknown }[] = [];
  desenharCenaObjetos(ox, oy, fila);
  sombrasInimigos(ox, oy, P); // sombras de toda a horda num passe só, no chão, antes dos corpos
  for (const e of J.inimigos) fila.push({ y: e.y + (e.tam || 8) * 0.63 - (e.z || 0) * 0, f: () => desenharInimigo(e, ox, oy, P) });
  for (const c of J.crias) fila.push({ y: c.y + 2, f: () => desenharCria(c, ox, oy) }); // servos entram na ordem de profundidade (antes ficavam embaixo de tudo)
  for (const f of J.fantasmas) {
    lg.globalAlpha = f.vida * 3;
    lg.drawImage(f.spr, Math.round(f.x - ox - f.spr.width / 2), Math.round(f.y - oy - f.spr.height / 2));
  }
  lg.globalAlpha = 1;
  // o herói do centro é a Lenda (ou o deus) escolhida no começo da run; sem Lenda, o Invocador básico
  fila.push({
    y: P.y + 6,
    f: () => {
      sombra(P.x - ox, P.y - oy + 6, 13);
      if (J.invuln > 0) lg.globalAlpha = Math.floor(J.t * 14) % 2 ? 0.6 : 1;
      const pisca = (J.piscaHeroi || 0) > 0; // contato: o herói pisca em branco por um instante
      if (pisca) {
        if (TEM_FILTRO) lg.filter = "brightness(2.4)";
        else (lg as CanvasRenderingContext2D).globalAlpha = 0.45; // sem filtro no canvas (Safari antigo): o herói pisca pela transparência
      }
      if (!SIM.ativo) auraPoder(P.x - ox, P.y - oy);
      if (!(LENDA() && desenharLenda(ox, oy))) desenharInvocador(P.x - ox, P.y - oy);
      if (pisca && TEM_FILTRO) lg.filter = "none";
      lg.globalAlpha = 1;
    }
  });
  R.selos.forEach(s => {
    if (s.mon) fila.push({ y: s.y + ALVO_ARTE[est(s)] / 2, f: () => desenharSelo(s, ox, oy, sombra) });
  });
  for (const t of J.totens) fila.push({ y: t.y + 1, f: () => desenharTotem(t, ox, oy) });
  fila.sort((a, b) => a.y - b.y);
  for (const it of fila) {
    lg.globalAlpha = 1;
    it.f();
  }
  lg.globalAlpha = 1;
  fimSombrasInimigos();
  desenharEstouros(ox, oy);
  desenharVfx(ox, oy, "frente");
  desenharColunaNivel(ox, oy);
  desenharFauna(ox, oy, "ar");
  desenharQuedas(ox, oy);
  desenharCenaAr(ox, oy);
  desenharVivoAr(ox, oy); // vapor e gotas (08l_cenario_vivo)
  desenharFauna(ox, oy, "ceu");
  J._nuvemFeita = false;
  desenharMapaLuz(ox, oy);
  desenharNuvens(ox, oy);
  desenharLuzAmbiente(ox, oy);
  desenharEscuridao(ox, oy);
  desenharBrilhoInimigos();
  desenharBrilhoCadaveres();
  // luzes aditivas
  lg.globalCompositeOperation = "lighter";
  for (const p of J.proj) desenharProjetil(p, ox, oy);
  for (const z of J.zonas) if (z.tipo === "espirito") desenharEspirito(z, ox, oy);
  for (const b of J.balas) desenharBala(b, ox, oy);
  for (const p of J.parts) desenharParticula(p, ox, oy);
  // anéis e raios com halo: traço largo e fraco por baixo, fino e forte por cima
  lg.lineCap = "round";
  lg.lineJoin = "round";
  const kEf = J.efeitos.length > 16 ? 16 / J.efeitos.length : 1; // muitos anéis juntos: cada um mais fraco (somados viravam um clarão branco)
  for (const f of J.efeitos) {
    const a = (f.vida / f.max) * kEf;
    lg.strokeStyle = f.cor;
    lg.fillStyle = f.cor;
    if (f.linha) {
      const n = 6,
        pts = [[f.x - ox, f.y - oy]];
      for (let i = 1; i < n; i++) {
        const t = i / n;
        pts.push([f.x + (f.x2 - f.x) * t - ox + rnd(-3.5, 3.5), f.y + (f.y2 - f.y) * t - oy + rnd(-3.5, 3.5)]);
      }
      pts.push([f.x2 - ox, f.y2 - oy]);
      for (const [lw, al, cor] of [
        [3.5, 0.25, f.cor],
        [1.3, 0.9, f.cor],
        [0.5, 1, "#ffffff"]
      ] as [number, number, string][]) {
        lg.globalAlpha = a * al;
        lg.strokeStyle = cor;
        lg.lineWidth = lw;
        lg.beginPath();
        lg.moveTo(pts[0][0], pts[0][1]);
        for (const q of pts) lg.lineTo(q[0], q[1]);
        lg.stroke();
      }
    } else {
      const q = 1 - f.vida / f.max,
        r = f.r * (0.55 + 0.6 * (1 - Math.pow(1 - q, 3)));
      /* abre rápido e desacelera */ lg.globalAlpha = a * 0.06;
      lg.beginPath();
      lg.arc(f.x - ox, f.y - oy, r, 0, Math.PI * 2);
      lg.fill();
      lg.globalAlpha = a * 0.2;
      lg.lineWidth = 2.6;
      lg.stroke();
      lg.globalAlpha = a * 0.7;
      lg.lineWidth = 0.8;
      lg.stroke();
    }
  }
  lg.lineWidth = 1;
  lg.lineCap = "butt";
  lg.lineJoin = "miter";
  desenharCenaLuz(ox, oy);
  desenharVivoLuz(ox, oy); // brasas, brilho do raio, brilhos da água e da neve (08l_cenario_vivo)
  desenharGolpesLuz(ox, oy);
  desenharVfx(ox, oy, "luz");
  lg.globalAlpha = 1;
  lg.globalCompositeOperation = "source-over";
  desenharQuedaChefe(ox, oy);
  // tela
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(lo, 0, 0, VW * S, VH * S);
  desenharCamadaArte();
  desenharCenaBrilho(ox, oy);
  bloomDasLuzes(ox, oy); // brilho só do que brilha (08g_luz)
  desenharQuedaTela(ctx as CanvasRenderingContext2D, ox, oy, S); // queda do chefe: escuro e chefe em branco por cima do brilho
  // luz quente em volta do jogador + vinheta das bordas: uma imagem pequena pronta, desenhada esticada (uma passada em vez de duas)
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(
    sobreposicao(J.desp > 0 ? COR[elementoDe(ativos()[0])] : "#ffd68c", J.desp > 0 ? 0.24 : 0.16, J.vida / J.vidaMax < 0.3 ? 0.8 : 0.62),
    (P.x - ox - VW / 2) * S - 10,
    (P.y - oy - VH / 2) * S - 10,
    W + 20,
    H + 20
  );
  ctx.imageSmoothingEnabled = false;
  if (J.vida / J.vidaMax < 0.3) {
    if (efeitosReduzidos()) {
      // Efeitos reduzidos: vinheta vermelha fixa nas bordas, sem a tela inteira piscar
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(vinhetaPerigo(), 0, 0, W, H);
      ctx.imageSmoothingEnabled = false;
    } else {
      ctx.globalAlpha = 0.12 + 0.08 * Math.sin(J.t * 8);
      ctx.fillStyle = "#c8473b";
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
  }
  // contato: pulso vermelho nas bordas (diz "você está sendo ferido" sem cobrir o centro)
  if ((J.pulsoBorda || 0) > 0 || (J.piscaHeroi || 0) > 0) {
    const pb = Math.max(0, J.pulsoBorda || 0);
    J.pulsoBorda = pb - (dt || 1 / 60);
    J.piscaHeroi = (J.piscaHeroi || 0) - (dt || 1 / 60);
    if (pb > 0) {
      const lw = Math.min(W, H) * 0.05;
      ctx.globalAlpha = (pb / 0.35) * 0.45;
      ctx.strokeStyle = "#e0402f";
      ctx.lineWidth = lw;
      ctx.strokeRect(lw / 2, lw / 2, W - lw, H - lw);
      ctx.globalAlpha = 1;
    }
  }
  if (J.flash) {
    J.flash.vida -= dt || 1 / 60;
    ctx.globalAlpha = Math.max(0, J.flash.vida) * (efeitosReduzidos() ? 0.1 : 0.4);
    ctx.fillStyle = J.flash.cor;
    /* clarão de tela mais leve: não ofusca */ ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    if (J.flash.vida <= 0) J.flash = null;
  }
  ctx.textAlign = "center";
  // números: valores grandes abreviados ("5,3k"); com a tela cheia, só críticos e super efetivos aparecem
  const cheio = J.nums.length > 8;
  // números: nascem com um pulo elástico, contorno escuro (lê em qualquer chão), crítico dourado com brilho; somem encolhendo
  ctx.lineJoin = "round";
  ctx.textBaseline = "middle";
  for (const n of J.nums) {
    if (cheio && n.tam <= 13) continue;
    const idade = (n.max || 0.8) - n.vida,
      v = n.v >= 1000 ? (n.v / 1000).toFixed(n.v >= 10000 ? 0 : 1).replace(".", ",") + "k" : String(n.v);
    const pulo = idade < 0.18 ? 1 + Math.sin((idade / 0.18) * Math.PI) * 0.55 * (1 - idade / 0.18) + 0.25 * (1 - idade / 0.18) : 1,
      some = n.vida < 0.22 ? 0.6 + (n.vida / 0.22) * 0.4 : 1,
      esc = pulo * some * (1 + (n.pop || 0) * 0.3);
    const crit = n.tam >= 20,
      X = (n.x - ox) * S,
      Y = (n.y - oy) * S,
      fs = Math.round(n.tam * 0.78 * esc * (crit ? 1.1 : 1)); /* números menores: menos poluição */
    ctx.globalAlpha = Math.min(1, n.vida * 3);
    ctx.font = `900 ${fs}px ${FONTE_NUM}`;
    ctx.lineWidth = Math.max(2.5, fs * 0.2);
    ctx.strokeStyle = "rgba(18,14,26,.92)";
    ctx.strokeText(v, X, Y);
    if (crit) {
      const gr = ctx.createLinearGradient(0, Y - fs / 2, 0, Y + fs / 2);
      gr.addColorStop(0, "#fffbe0");
      gr.addColorStop(0.5, "#ffe066");
      gr.addColorStop(1, "#ff9a3d");
      ctx.fillStyle = gr;
      ctx.shadowColor = "rgba(255,190,60,.85)";
      ctx.shadowBlur = fs * 0.5;
    } else ctx.fillStyle = n.cor;
    ctx.fillText(v, X, Y);
    ctx.shadowBlur = 0;
  }
  ctx.textBaseline = "alphabetic";
  for (const t of J.textos) {
    ctx.globalAlpha = Math.min(1, t.vida * 2);
    const k = t.vida > 0.95 ? 1 + (t.vida - 0.95) * 4 : 1;
    ctx.font = `800 ${Math.round(t.tam * k)}px ${FONTE_TEXTO}`;
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(3, t.tam * 0.24);
    ctx.strokeStyle = "rgba(18,14,26,.92)";
    ctx.strokeText(t.t, (t.x - ox) * S, (t.y - oy) * S);
    ctx.fillStyle = t.cor;
    ctx.fillText(t.t, (t.x - ox) * S, (t.y - oy) * S);
  }
  ctx.globalAlpha = 1;
  desenharFalas(ox, oy);
  desenharBarraChefe();
  desenharAvisos();
  desenharConquista();
  desenharAbertura();
  if (toque) {
    ctx.strokeStyle = "rgba(242,231,201,.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(toque.ox, toque.oy, 40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(242,231,201,.35)";
    const dx = toque.x - toque.ox,
      dy = toque.y - toque.oy,
      d = Math.min(40, Math.hypot(dx, dy)),
      a = Math.atan2(dy, dx);
    ctx.beginPath();
    ctx.arc(toque.ox + Math.cos(a) * d, toque.oy + Math.sin(a) * d, 14, 0, Math.PI * 2);
    ctx.fill();
  }
}
// monstro da equipe: quadro da folha (ou imagem fixa) + "corpo" por código: antecipação e esticada no ataque,
// investida na direção do alvo, inclinação ao andar, virada suave, pulinho/respiração sem folha e pulo de tamanho ao evoluir
// ---------------------------------------------------------------- aura das skins especiais
// Épica: violeta, discreta. Lendária: dourada, com halo maior, faíscas e um reflexo de luz que atravessa o corpo a cada
// poucos segundos (o brilho de "carta rara" dos jogos de coleção). Só desenho: nada disso roda na simulação.
type Aura = { cor: string; luz: string; r: number; a: number; faisca: number; reflexo: boolean };
const AURA: Record<string, Aura | undefined> = {
  epico: { cor: "#c48aff", luz: "#a46cff", r: 0.85, a: 0.22, faisca: 0.12, reflexo: false },
  lendario: { cor: "#ffd34a", luz: "#ffb830", r: 1.05, a: 0.3, faisca: 0.25, reflexo: true }
};
function auraSkin(A: Aura, x: number, pe: number, alvo: number, t: number, wx: number, wy: number) {
  const pul = 0.5 + 0.5 * Math.sin(t * 2.2),
    cy = pe - alvo * 0.5,
    r = alvo * A.r * (1 + 0.06 * pul);
  lg.globalCompositeOperation = "lighter";
  // halo atrás do corpo, respirando devagar
  lg.globalAlpha = A.a * (0.75 + 0.25 * pul);
  lg.drawImage(bolhaCor(J.cena!, A.luz), x - r, cy - r, r * 2, r * 2);
  // anel de luz no chão, um pouco maior que o do elemento
  lg.globalAlpha = A.a * 0.9;
  lg.drawImage(bolhaCor(J.cena!, A.cor), x - r * 0.9, pe - r * 0.28, r * 1.8, r * 0.56);
  if (QUAL > 0) {
    // faíscas subindo em volta (poucas: é destaque, não fumaça)
    if (Math.random() < A.faisca)
      J.parts.push({
        x: wx + rnd(-alvo * 0.45, alvo * 0.45),
        y: wy + alvo * 0.5 - rnd(0, alvo * 0.7),
        vx: rnd(-4, 4),
        vy: -rnd(14, 28),
        vida: rnd(0.5, 0.9),
        max: 0.9,
        cor: Math.random() < 0.35 ? "#ffffff" : A.cor,
        tam: 1,
        g: 0
      });
  }
  lg.globalAlpha = 1;
  lg.globalCompositeOperation = "source-over";
}
// reflexo: faixa clara inclinada que atravessa o corpo (só dentro do desenho) a cada ~3,5 s
const REFLEXO = document.createElement("canvas"),
  rg = REFLEXO.getContext("2d")!;
function reflexoSkin(spr: HTMLCanvasElement, x: number, y: number, w: number, h: number, t: number) {
  const fase = (t % 3.5) / 0.7; // 0,7 s de passagem, depois 2,8 s parado
  if (fase > 1) return;
  const W = spr.width,
    H = spr.height;
  if (REFLEXO.width !== W || REFLEXO.height !== H) {
    REFLEXO.width = W;
    REFLEXO.height = H;
  } else rg.clearRect(0, 0, W, H);
  rg.globalCompositeOperation = "source-over";
  rg.drawImage(spr, 0, 0);
  rg.globalCompositeOperation = "source-in";
  const cx = -W * 0.4 + fase * W * 1.8,
    g = rg.createLinearGradient(cx - W * 0.25, 0, cx + W * 0.25, H * 0.5);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.5, "rgba(255,248,220,0.85)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  rg.fillStyle = g;
  rg.fillRect(0, 0, W, H);
  lg.globalCompositeOperation = "lighter";
  lg.globalAlpha = 0.55 * Math.sin(fase * Math.PI);
  lg.drawImage(REFLEXO, x, y, w, h);
  lg.globalAlpha = 1;
  lg.globalCompositeOperation = "source-over";
}
// gema que saltou da elite/mini: altura só de desenho (x/y da simulação não mudam), parábola de 0,35 s e um quique
function alturaArco(g: Gema) {
  if (g.arco == null) return 0;
  const t = relogioDesenho() - g.arco;
  if (t < 0) return 0;
  if (t < 0.35) {
    const u = t / 0.35;
    return 40 * u * (1 - u); // sobe até 10 px
  }
  if (t < 0.5) {
    const u = (t - 0.35) / 0.15;
    return 10 * u * (1 - u); // quica 2,5 px
  }
  g.arco = undefined;
  return 0;
}
export function desenharSelo(s: Selo, ox: number, oy: number, sombra) {
  movSelo(s);
  const anim = quadroAnimSelo(s),
    spr = anim || spriteSelo(s),
    x = s.x - ox,
    y = s.y - oy,
    alvo = spr._alvo || spr.width,
    pe = y + alvo / 2,
    t = J.t;
  if (spr._src) spr._tinta = true; // tinta comum de contorno (ver tingirContorno)
  if (s._prox && s._prox._src) s._prox._tinta = true;
  const dt = Math.min(0.1, Math.max(0, t - (s._td ?? t)));
  s._td = t;
  const vel = s._vel || 0,
    anda = Math.min(1, vel / 40),
    e = est(s);
  if (s._eAnt != null && s._eAnt !== e && s._eMon === s.mon) {
    s._pop = 1;
    luzFlash(s.x, s.y, COR[elementoDe(s)], 60, 0.5);
    particulas(s.x, s.y, COR[elementoDe(s)], 14, 60);
  }
  s._eAnt = e;
  s._eMon = s.mon;
  s._pop = Math.max(0, (s._pop || 0) - dt * 1.8);
  const fxAlvo = s.esq ? -1 : 1;
  if (s._fx != null && s._fx !== fxAlvo) s._vira = 1;
  s._fx = fxAlvo;
  s._vira = Math.max(0, (s._vira || 0) - dt * 7);
  let sx = 1,
    sy = 1,
    lunge = 0,
    rot = 0,
    hop = 0;
  const ta = s.atkT != null && t >= s.atkT ? t - s.atkT : 9;
  // Movimento sem amassar a arte: o monstro sobe/desce (hop), inclina (rot) e avança (lunge); a largura e a altura do
  // desenho não mudam. Antes agachava 13%, esticava 15% e "respirava" apertando a altura: com a arte pintada o bicho
  // parecia achatado. Só o impacto do golpe tem 2% de escala, igual nos dois eixos.
  if (ta < 0.06) {
    const k = ta / 0.06;
    rot = -0.07 * k * fxAlvo;
    lunge = -0.8 * k;
  } // antecipação: recua e inclina para trás
  else if (ta < 0.42) {
    const k = (ta - 0.06) / 0.36,
      o = Math.sin(k * Math.PI * 2) * (1 - k);
    sx = sy = 1 + 0.02 * Math.max(0, o);
    rot = 0.05 * o * fxAlvo;
    lunge = Math.sin(Math.min(1, k * 1.6) * Math.PI) * 2.4;
    hop = Math.max(0, o) * 0.8;
  } // bote para a frente e volta com mola
  rot += Math.max(-0.12, Math.min(0.12, (s._vx || 0) / 260)); // inclina para onde anda
  if (!anim) {
    if (anda > 0.1) hop += Math.abs(Math.sin(t * 12 + s.x * 0.01)) * 1.8 * anda;
    else hop += (Math.sin(t * 2.6 + s.x * 0.1) + 1) * 0.35;
  } else if (anda < 0.1) {
    hop += (Math.sin(t * 2.2 + s.x * 0.1) + 1) * 0.25; // respira subindo meio pixel
    // de vez em quando um gesto: pulinho de alegria ou uma olhada para o outro lado
    const ciclo = (t + (s.x % 13)) % 7;
    if (ciclo < 0.35) hop += Math.sin((ciclo / 0.35) * Math.PI) * 2.6;
  } else {
    const pa = Math.abs(Math.sin(t * 9 + s.x * 0.01));
    hop += pa * 1.1 * anda;
    rot += Math.sin(t * 9 + s.x! * 0.01) * 0.02 * anda;
  } // andando: sobe e desce no ritmo dos passos e balança de um pé para o outro
  // o especial está para sair (menos de 0,4 s): o monstro treme juntando força e a soltura vem com a mola do golpe
  const carga = !SIM.ativo && s.cdEsp != null && s.cdEsp > 0 && s.cdEsp < 0.4 ? 1 - s.cdEsp / 0.4 : 0;
  if (carga > 0) {
    lunge += Math.sin(t * 70) * 0.5 * carga;
    rot -= 0.05 * carga * fxAlvo;
  }
  if (s._vira > 0) hop += Math.sin(s._vira * Math.PI) * 1.6; // virou de lado: um pulinho
  const pk = 1 - s._pop,
    esc = s._pop > 0 ? 1 + 0.32 * Math.sin(pk * Math.PI * 3) * (1 - pk) : 1,
    fx = fxAlvo;
  sombra(x + lunge * fxAlvo * 0.6, pe - 1, alvo * 0.75 * (1 - hop * 0.06) * Math.min(1.2, esc));
  sombraProjetada(spr, x, pe, spr.width, spr.height, s._fx < 0, 1, s);
  // luz do elemento: brilho no chão em volta dos pés (respira devagar; mais forte no Despertar e à noite)
  if (!SIM.ativo && QUAL > 0) {
    const cor = COR[elementoDe(s)],
      r = alvo * (J.desp > 0 ? 1.25 : 0.95),
      pul = 0.5 + 0.5 * Math.sin(t * 2.4 + s.x * 0.05),
      a = (0.1 + 0.08 * nivelEscuro() + 0.04 * pul) * (J.desp > 0 ? 2 : 1);
    lg.globalCompositeOperation = "lighter";
    lg.globalAlpha = Math.min(0.6, a);
    lg.drawImage(bolhaCor(J.cena, cor), x - r, pe - r * 0.42, r * 2, r * 0.84);
    lg.globalAlpha = Math.min(0.35, a * 0.55);
    lg.drawImage(bolhaCor(J.cena, cor), x - r * 0.7, pe - alvo * 0.55 - r * 0.5, r * 1.4, r);
    lg.globalAlpha = 1;
    // anel de equipe: elipse fina na cor do elemento com três marcas girando devagar (como a marcação de time dos jogos de ação)
    const ra = alvo * 0.48,
      rb = ra * 0.36,
      gi = t * 0.9 + s.x * 0.01;
    lg.strokeStyle = cor;
    lg.lineWidth = 0.8;
    lg.globalAlpha = 0.55;
    lg.beginPath();
    lg.ellipse(x, pe - 0.5, ra, rb, 0, 0, Math.PI * 2);
    lg.stroke();
    // as três marcas mostram o caminho até a próxima evolução: cada uma cresce com o progresso de nível; faltando 1 nível
    // o anel pulsa e solta faíscas; na forma final o anel fica fechado e parado
    const eAt = est(s),
      fim = eAt >= NIV.length - 1,
      prog = fim ? 1 : Math.max(0, Math.min(1, (s.nivel - NIV[eAt]) / Math.max(1, NIV[eAt + 1] - NIV[eAt]))),
      quase = !fim && NIV[eAt + 1] - s.nivel <= 1,
      arco = fim ? (Math.PI * 2) / 3 : 0.25 + prog * 1.6,
      giro = fim ? 0 : gi;
    lg.lineWidth = quase ? 1.4 + 0.5 * (0.5 + 0.5 * Math.sin(t * 8)) : 1.4;
    lg.globalAlpha = quase ? 0.75 + 0.25 * Math.sin(t * 8) : 0.9;
    for (let i = 0; i < 3; i++) {
      const a0 = giro + (i * Math.PI * 2) / 3;
      lg.beginPath();
      lg.ellipse(x, pe - 0.5, ra, rb, 0, a0, a0 + arco);
      lg.stroke();
    }
    lg.globalAlpha = 1;
    if (quase && Math.random() < 0.03)
      J.parts.push({
        x: s.x! + rnd(-ra, ra),
        y: s.y! + alvo * 0.4,
        vx: 0,
        vy: -rnd(18, 30),
        vida: 0.7,
        max: 0.7,
        cor: "#ffffff",
        tam: 1,
        g: 0
      });
    lg.globalCompositeOperation = "source-over";
    lg.lineWidth = 1;
  }
  const w = spr.width,
    h = spr.height,
    peS = spr._pe || h;
  if (carga > 0 && QUAL > 0) {
    // seis traços curtos da cor do elemento correm para o corpo
    const cor = COR[elementoDe(s)],
      cy = pe - alvo * 0.5,
      R0 = 4 + 18 * (1 - carga);
    lg.strokeStyle = cor;
    lg.lineWidth = 1;
    lg.globalAlpha = 0.4 + 0.5 * carga;
    lg.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + s.x! * 0.01;
      lg.moveTo(x + Math.cos(a) * R0, cy + Math.sin(a) * R0 * 0.8);
      lg.lineTo(x + Math.cos(a) * (R0 + 4), cy + Math.sin(a) * (R0 + 4) * 0.8);
    }
    lg.stroke();
    lg.globalAlpha = 1;
  }
  // skin especial (Épica ou Lendária): aura atrás do corpo para a raridade se ler de longe
  const aura = !SIM.ativo && s.mon ? AURA[rarArte(s.mon.rar)] : null;
  if (aura) auraSkin(aura, x, pe - hop, alvo, t + s.x! * 0.013, s.x!, s.y!);
  lg.save();
  lg.translate(x + lunge * fxAlvo, pe - hop);
  lg.rotate(rot);
  lg.scale(fx * sx * esc, sy * esc);
  // contorno de luz na cor do elemento, por trás do corpo (lê em chão claro e brilha à noite); a skin especial tem o
  // contorno na cor da raridade em qualquer qualidade (é o que a distingue de longe, também no celular fraco)
  if (!SIM.ativo && (QUAL > 0 || aura)) {
    const sil = silhueta(spr, aura ? aura.cor : COR[elementoDe(s)]),
      d = aura ? 1.1 : 0.9,
      a0 = (aura ? 0.55 : 0.38) + (aura ? 0.2 : 0.12) * Math.sin(t * 3 + s.x * 0.1);
    lg.globalAlpha = a0;
    for (const [ddx, ddy] of [
      [-d, 0],
      [d, 0],
      [0, -d],
      [0, d]
    ] as [number, number][])
      lg.drawImage(sil, -w / 2 + ddx, -peS + ddy, w, h);
    lg.globalAlpha = 1;
  }
  desenharSprite(spr, -w / 2, -peS, w, h);
  rimLuz(spr, -w / 2, -peS, w, h, s);
  if (anim && s._prox && s._mix > 0.05) {
    const a0 = lg.globalAlpha;
    lg.globalAlpha = a0 * s._mix;
    desenharSprite(s._prox, -w / 2, -peS, w, h);
    lg.globalAlpha = a0;
  } // quadro intermediário: mistura com o próximo
  if (s._pop > 0) {
    lg.globalCompositeOperation = "lighter";
    lg.globalAlpha = Math.min(1, s._pop * 1.2) * 0.85;
    lg.drawImage(branco(spr), -w / 2, -peS, w, h);
    lg.globalCompositeOperation = "source-over";
    lg.globalAlpha = 1;
  }
  if (aura && aura.reflexo) reflexoSkin(spr, -w / 2, -peS, w, h, t + s.x! * 0.013);
  lg.restore();
  if (s.furia > 0 && J.cena) {
    const pf = 0.5 + 0.5 * Math.sin(t * 14 + s.x);
    lg.globalCompositeOperation = "lighter";
    lg.globalAlpha = 0.3 + 0.2 * pf;
    lg.drawImage(bolhaCor(J.cena, "#ff5a4a"), x - alvo * 0.7, pe - alvo * 1.05, alvo * 1.4, alvo * 1.2);
    lg.globalCompositeOperation = "source-over";
    lg.globalAlpha = 1;
    if (QUAL > 0 && Math.random() < 0.25)
      J.parts.push({
        x: s.x + rnd(-5, 5),
        y: s.y + rnd(-2, 6),
        vx: rnd(-6, 6),
        vy: -rnd(25, 50),
        vida: rnd(0.3, 0.6),
        max: 0.6,
        cor: Math.random() < 0.5 ? "#ffb040" : "#ff5a4a",
        tam: 1,
        forma: "brasa",
        g: -30
      });
  }
}
// totem do Xamã: poste de madeira esculpido com rosto, asas laterais e uma gema na cor do elemento que pulsa e ilumina o chão
export function desenharTotem(t: Totem, ox: number, oy: number) {
  const x = t.x - ox,
    y = t.y - oy,
    tm = J.t + (t.x % 7),
    pul = 0.5 + 0.5 * Math.sin(tm * 4),
    cor = t.cor || "#9ff07a";
  sombraContato(x, y + 0.5, 9, 0.5);
  lg.globalCompositeOperation = "lighter";
  lg.globalAlpha = 0.25 + 0.2 * pul;
  lg.drawImage(bolhaCor(J.cena, cor), x - 11, y - 4, 22, 8);
  lg.globalAlpha = 0.35 + 0.25 * pul;
  lg.drawImage(bolhaCor(J.cena, cor), x - 6, y - 19, 12, 12);
  lg.globalAlpha = 1;
  lg.globalCompositeOperation = "source-over";
  const pau = lg.createLinearGradient(x - 2.5, 0, x + 2.5, 0);
  pau.addColorStop(0, "#3a2416");
  pau.addColorStop(0.45, "#8a5a32");
  pau.addColorStop(1, "#4a2c18");
  lg.fillStyle = pau;
  lg.beginPath();
  lg.moveTo(x - 2.4, y);
  lg.lineTo(x - 2.1, y - 11);
  lg.quadraticCurveTo(x, y - 13.5, x + 2.1, y - 11);
  lg.lineTo(x + 2.4, y);
  lg.closePath();
  lg.fill();
  lg.fillStyle = "#5a3a20";
  lg.beginPath();
  lg.moveTo(x - 2.2, y - 9);
  lg.lineTo(x - 5, y - 11);
  lg.lineTo(x - 2.2, y - 7);
  lg.moveTo(x + 2.2, y - 9);
  lg.lineTo(x + 5, y - 11);
  lg.lineTo(x + 2.2, y - 7);
  lg.fill(); // asas
  lg.fillStyle = "#1a0e08";
  lg.fillRect(x - 1.4, y - 6.2, 1, 0.8);
  lg.fillRect(x + 0.4, y - 6.2, 1, 0.8);
  lg.fillRect(x - 1, y - 4, 2, 0.6); // rosto
  lg.strokeStyle = "#2a180c";
  lg.lineWidth = 0.4;
  lg.beginPath();
  lg.moveTo(x - 2.2, y - 2.5);
  lg.lineTo(x + 2.2, y - 2.5);
  lg.moveTo(x - 2.1, y - 8.2);
  lg.lineTo(x + 2.1, y - 8.2);
  lg.stroke();
  lg.fillStyle = cor;
  lg.beginPath();
  lg.arc(x, y - 13, 1.7 + 0.3 * pul, 0, Math.PI * 2);
  lg.fill();
  lg.fillStyle = "#ffffff";
  lg.globalAlpha = 0.8;
  lg.beginPath();
  lg.arc(x - 0.5, y - 13.5, 0.6, 0, Math.PI * 2);
  lg.fill();
  lg.globalAlpha = 1;
  lg.lineWidth = 1;
}
// Invocador: o herói da tela inicial, visto de costas em 3/4 (como na capa): cabelo castanho arrepiado, cachecol azul-marinho,
// capa creme com estrela e borda dourada que esvoaça para trás, ombreiras e braçadeiras de bronze, túnica azul-marinho,
// perneiras e botas de couro e espada longa com guarda dourada (a lâmina brilha na cor do elemento do primeiro monstro).
// Desenhado em vetor (nítido em qualquer resolução), com passada, respiração, capa ao vento e balanço da espada.
// ---------------------------------------------------------------- Invocador: pixel art de frente, estilo Vampire Survivors
// Cabeçudo e simpático: cabelo castanho com topete, olhos grandes, cachecol azul-marinho, capa creme, túnica azul com cinto
// dourado e espada curta com a gema do elemento. Olha para o lado em que anda (espelhado), anda com as pernas alternando e
// o corpo balançando, respira parado e pisca de vez em quando. Antes era um desenho vetorial de costas, difícil de ler.
export const HEROI = {
  // proporção de herói (cabeça ~1/3 da altura; antes era metade, cabeçudo demais): cabelo em tons com reflexo, olhos com brilho,
  // bochechas, cachecol vermelho, capa azul por trás, túnica creme com cinto dourado, botas de couro e espada com guarda dourada
  pal: {
    o: "#2b1a24",
    H: "#7a4222",
    h: "#552c16",
    j: "#a8622c",
    y: "#dc9a52",
    S: "#fbd8b6",
    s: "#e2a684",
    E: "#2a1f3a",
    I: "#4a86e8",
    w: "#ffffff",
    N: "#c8403a",
    n: "#8a2a26",
    C: "#2f4c8e",
    c: "#1f3468",
    k: "#4a70b8",
    T: "#efe2c2",
    t: "#c4ae86",
    G: "#f4c85c",
    g: "#a87a2a",
    B: "#5a3a22",
    P: "#3c3256",
    p: "#2a2240",
    O: "#86532a",
    q: "#4e2e16",
    M: "#f2f7fd",
    l: "#a8b6c8",
    r: "#f0a0a0",
    L: "#7a5236"
  },
  cab: [
    "........oooo........",
    "......ooHjjHoo......",
    ".....oHjyyjjHHo.....",
    "....oHjjjHHHHHHo....",
    "....oHHHHHHHhHHo....",
    "....ohHSSSSSShHo....",
    "....ohSwESSwESho....",
    "....ohSSESSSESSo....",
    ".....oSrSssSrSo.....",
    "......oSSsSSSo......",
    ".......oooooo......."
  ],
  corpo: [
    "......oNNNNNNo......",
    "....ooNNNNNNnNoo....",
    "...okCoTTNNTToCko...",
    "..okCCoTTTNTTToCco..",
    "..oCCoSoTTTTToSoCo..",
    "..oCCoSoTGGGGToSoco.",
    "..okcoSoTTgTTToSocco",
    "..oCcooTTTTTTToocco.",
    "..oCc.otTTTTTto.cco.",
    "...oc.otttttttto.co.",
    "....o.oooooooooo.o.."
  ],
  pernas: {
    p: [
      ".......oPPoPPo......",
      ".......oPPoPPo......",
      ".......oPpoPpo......",
      "......oOOOoOOOo.....",
      "......oOqqoOqqo.....",
      "......ooooooooo....."
    ],
    a: [
      ".......oPPoPPo......",
      "......oPPo.oPpo.....",
      "......oOOo.oPpo.....",
      ".....oOOOo.oOOOo....",
      ".....oOqqo.oOqqo....",
      ".....ooooo.ooooo...."
    ],
    b: [
      ".......oPPoPPo......",
      ".......oPpo.oPPo....",
      "......oOOOo.oPpo....",
      "......oOqqo.oOOOo...",
      "......ooooo.oOqqo...",
      "............ooooo..."
    ]
  },
  espada: [
    [17, 12, "o"],
    [17, 13, "G"],
    [16, 14, "o"],
    [17, 14, "G"],
    [18, 14, "o"],
    [17, 15, "o"],
    [17, 16, "M"],
    [17, 17, "M"],
    [17, 18, "l"],
    [17, 19, "l"],
    [17, 20, "l"],
    [17, 21, "o"]
  ],
  cache: new Map()
};
// quadro do herói: pernas (p parado, a e b passada), corpo e cabeça descidos 'bob' px, olhos fechados se 'pisca'; a gema da espada leva a cor do elemento
export function quadroHeroi(pernas, bob, pisca, corGema) {
  const k = pernas + bob + (pisca ? 1 : 0) + corGema;
  if (HEROI.cache.has(k)) return HEROI.cache.get(k);
  const nc = HEROI.cab.length,
    ncp = HEROI.corpo.length,
    W = 20,
    H = nc + ncp + HEROI.pernas.p.length + 1,
    c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!,
    px = (x, y: number, ch) => {
      const cor = ch === "X" ? corGema : HEROI.pal[ch];
      if (!cor) return;
      g.fillStyle = cor;
      g.fillRect(x, y, 1, 1);
    };
  HEROI.pernas[pernas].forEach((L, y) => {
    for (let x = 0; x < W; x++) if (L[x] !== ".") px(x, nc + ncp - 1 + y, L[x]);
  });
  HEROI.corpo.forEach((L, y) => {
    for (let x = 0; x < W; x++) if (L[x] !== ".") px(x, nc - 1 + y + bob, L[x]);
  });
  HEROI.cab.forEach((L, y) => {
    for (let x = 0; x < W; x++) {
      let ch = L[x];
      if (ch === ".") continue;
      if (pisca && (ch === "E" || ch === "w" || ch === "I")) ch = y === 7 ? "E" : "S";
      px(x, y + bob, ch);
    }
  });
  for (const [x, y, ch] of HEROI.espada) px(x, y + bob, ch);
  px(17, 13 + bob, "X"); // gema do elemento no pomo
  HEROI.cache.set(k, c);
  return c;
}
// ---------------------------------------------------------------- herói na mesma grade dos monstros
// A arte dos monstros tem ~2 pixels de arte por pixel de mundo e é ampliada "nítida e lisa"; o herói tinha 1 pixel de arte
// por pixel de mundo, ampliado bloco a bloco (4-5 pixels do aparelho cada, e blocos de tamanhos diferentes porque a escala
// não é inteira). Aqui o herói passa pelo mesmo caminho dos monstros: dobra a resolução com a regra clássica de pixel art
// (Scale2x/EPX: só arredonda as diagonais em escada; nenhuma cor nova, nenhum pixel isolado some), amplia por um fator inteiro
// e a tela reduz suave até o tamanho certo. Mesmo desenho, mesmo tamanho, meio bloco de grão: do tamanho do grão dos monstros.
function escala2x(src: HTMLCanvasElement, tinta: number) {
  const w = src.width,
    h = src.height,
    o = document.createElement("canvas");
  o.width = w * 2;
  o.height = h * 2;
  try {
    const a = new Uint32Array(src.getContext("2d")!.getImageData(0, 0, w, h).data.buffer),
      im = o.getContext("2d")!.createImageData(w * 2, h * 2),
      b = new Uint32Array(im.data.buffer),
      px = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : a[y * w + x]);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const P = a[y * w + x],
          A = px(x, y - 1),
          B = px(x + 1, y),
          C = px(x - 1, y),
          D = px(x, y + 1),
          i = y * 2 * w * 2 + x * 2;
        b[i] = C === A && C !== D && A !== B ? A : P;
        b[i + 1] = A === B && A !== C && B !== D ? B : P;
        b[i + w * 2] = D === C && D !== B && C !== A ? C : P;
        b[i + w * 2 + 1] = B === D && B !== A && D !== C ? D : P;
      }
    // contorno de fora com meio bloco: a linha escura que toca o vazio sai, a de dentro fica. O herói fica com a linha da
    // grossura da tinta dos monstros (ver tingirContorno) e 1 pixel de mundo mais estreito, o que não se nota
    if (tinta) {
      const W2 = w * 2,
        H2 = h * 2,
        vazio = (x: number, y: number) => x < 0 || y < 0 || x >= W2 || y >= H2 || b[y * W2 + x] >>> 24 === 0,
        sai: number[] = [];
      for (let y = 0; y < H2; y++)
        for (let x = 0; x < W2; x++)
          if (b[y * W2 + x] === tinta && (vazio(x - 1, y) || vazio(x + 1, y) || vazio(x, y - 1) || vazio(x, y + 1))) sai.push(y * W2 + x);
      for (const i of sai) b[i] = 0;
    }
    o.getContext("2d")!.putImageData(im, 0, 0);
  } catch (err) {
    const g = o.getContext("2d")!;
    g.imageSmoothingEnabled = false;
    g.drawImage(src, 0, 0, w * 2, h * 2);
  }
  return o;
}
/** versão lisa do quadro do herói para a resolução atual (presa no próprio quadro; o desenho comum troca sozinho por ela) */
export function heroiLiso(c: HTMLCanvasElement) {
  if (SIM.ativo || Q <= 1) return null;
  const m = Math.max(1, Math.min(4, Math.ceil((Q * 1.25) / 2)));
  if (c._hi && c.hiK === m) return c._hi;
  const [r, g0, b0] = hexRgb(HEROI.pal.o),
    e = escala2x(c, ((255 << 24) | (b0 << 16) | (g0 << 8) | r) >>> 0),
    h = document.createElement("canvas");
  h.width = e.width * m;
  h.height = e.height * m;
  const g = h.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  g.drawImage(e, 0, 0, h.width, h.height);
  c._hi = h;
  c.hiK = m;
  return h;
}
export let LADO_INVOCADOR = 1; // para que lado o herói olhava por último (antes ficava pendurado na própria função)
export function desenharInvocador(x: number, y: number) {
  const vel = Math.hypot(J.pvx || 0, J.pvy || 0),
    anda = vel > 6,
    t = J.t;
  const lado = J.dir && J.dir.x < -0.1 ? -1 : J.dir && J.dir.x > 0.1 ? 1 : LADO_INVOCADOR;
  LADO_INVOCADOR = lado;
  const a0 = ativos()[0],
    el = a0 ? elementoDe(a0) : R.pacto && R.pacto[0],
    cor = COR[el] || "#7fe0ff";
  let pernas = "p",
    bob = 0;
  if (anda) {
    const f = Math.floor(t * 9) % 4;
    pernas = ["a", "p", "b", "p"][f];
    bob = f % 2 === 0 ? 1 : 0;
  } else bob = Math.floor(t * 1.6) % 2; // passada; parado respira
  const pisca = t % 3.4 < 0.12,
    spr = quadroHeroi(pernas, bob, pisca, cor),
    liso = heroiLiso(spr);
  const suave = lg.imageSmoothingEnabled;
  lg.imageSmoothingEnabled = !!liso; // a versão lisa reduz suave (como a arte dos monstros); sem ela, bloco a bloco
  luzPesHeroi(Math.round(x), Math.round(y) + 8, cor);
  // a mesma sombra de contato dos inimigos e da equipe (o herói era o único sem ela e parecia colado por cima do chão)
  if (!SIM.ativo) sombraContato(Math.round(x), Math.round(y) + 7, spr.width * 0.62, 0.45);
  sombraProjetada(spr, Math.round(x), Math.round(y) + 7, spr.width, spr.height, lado < 0, 1, J.jogador);
  lg.save();
  lg.translate(Math.round(x), Math.round(y) + 7);
  lg.scale(lado, 1);
  contornoHeroi(spr, -10, -spr.height, spr.width, spr.height, cor);
  lg.drawImage(spr, -10, -spr.height);
  rimLuz(spr, -10, -spr.height, spr.width, spr.height, J.jogador);
  lg.restore();
  lg.imageSmoothingEnabled = suave;
  // brilho do elemento na gema da espada
  const gx = x + lado * 7.5,
    gy = y + 7 - spr.height + 13.5 + bob,
    pul = 0.5 + 0.5 * Math.sin(t * 4),
    [r1, g1, b1] = hexRgb(cor);
  lg.globalCompositeOperation = "lighter";
  const gg = lg.createRadialGradient(gx, gy, 0, gx, gy, 3 + pul);
  gg.addColorStop(0, `rgba(${r1},${g1},${b1},${0.5 + 0.2 * pul})`);
  gg.addColorStop(1, `rgba(${r1},${g1},${b1},0)`);
  lg.fillStyle = gg;
  lg.fillRect(gx - 5, gy - 5, 10, 10);
  lg.globalCompositeOperation = "source-over";
}
// até 4 versões prontas (vida baixa, Despertar, troca do 1º monstro alternam entre elas sem refazer)
export const SOBRE = new Map<string, HTMLCanvasElement>();
export function sobreposicao(cor: string, aLuz, aVin) {
  const k = cor + "|" + aLuz + "|" + aVin + "|" + W + "x" + H;
  const ja = SOBRE.get(k);
  if (ja) return ja;
  let c: HTMLCanvasElement;
  if (SOBRE.size >= 4) {
    const k0 = SOBRE.keys().next().value!;
    c = SOBRE.get(k0)!;
    SOBRE.delete(k0);
  } else c = document.createElement("canvas");
  // um quarto da tela, calculada pixel a pixel já pontilhada (sem ler a imagem de volta): a vinheta escura fazia anéis de
  // faixas à noite. Em meia resolução, desenhada e depois lida e regravada, travava 10-40 ms a cada troca de versão
  const w = Math.max(16, Math.round(W / 4)),
    h = Math.max(16, Math.round(H / 4));
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!,
    im = g.createImageData(w, h),
    d = im.data,
    T = pontos(),
    m = Math.min(w, h),
    r0 = m * 0.3,
    r1 = Math.max(w, h) * 0.75,
    rl = m * 0.45,
    [lr, lgc, lb] = hexRgb(cor);
  // mesma conta dos dois degradês radiais de antes: vinheta (10,8,20) por cima, luz somada ("lighter") no meio
  for (let y = 0, i = 0; y < h; y++) {
    const dy = y + 0.5 - h / 2,
      linha = (y & 63) << 6;
    for (let x = 0; x < w; x++, i += 4) {
      const dx = x + 0.5 - w / 2,
        dist = Math.sqrt(dx * dx + dy * dy),
        av = aVin * Math.max(0, Math.min(1, (dist - r0) / (r1 - r0))),
        al = aLuz * Math.max(0, 1 - dist / rl),
        A = Math.min(1, av + al),
        n = T[linha | (x & 63)] * 3; // ±1,5/255
      if (A <= 0) continue;
      d[i] = (10 * av + lr * al) / A + n;
      d[i + 1] = (8 * av + lgc * al) / A + n;
      d[i + 2] = (20 * av + lb * al) / A + n;
      d[i + 3] = A * 255 + n;
    }
  }
  g.putImageData(im, 0, 0);
  c._suave = true;
  SOBRE.set(k, c);
  return c;
}
// ---------------------------------------------------------------- recompensa na tela (só desenho)
const BRADOS: [number, string][] = [
  [10, "Bom!"],
  [25, "Ótimo!"],
  [50, "Incrível!"],
  [100, "Insano!"],
  [150, "Lendário!"],
  [200, "ELEMENTAR!"],
  [300, "IMPARÁVEL!"]
];
const COR_BRADO: Record<number, string> = {
  10: "#fff3c4",
  25: "#ffe08a",
  50: "#ffb040",
  100: "#ff8a5a",
  150: "#ffd34a",
  200: "#ff6ad0",
  300: "#9fe0ff"
};
// anel de recarga de um botão de ação: grava --p só quando o valor muda (passos de 0,5%)
function anelRecarga(id: string, p: number) {
  const el = $(id),
    v = (Math.round(Math.max(0, Math.min(1, p)) * 200) / 200).toFixed(3);
  if (el && el._p !== v) {
    el._p = v;
    el.style.setProperty("--p", v);
  }
}
// vinheta vermelha de vida baixa (Efeitos reduzidos): imagem pequena pronta, desenhada esticada
let vinhetaPerigoC: HTMLCanvasElement | null = null;
function vinhetaPerigo() {
  if (!vinhetaPerigoC) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!,
      gr = g.createRadialGradient(64, 64, 30, 64, 64, 91);
    gr.addColorStop(0, "rgba(200,71,59,0)");
    gr.addColorStop(1, "rgba(200,71,59,.5)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    vinhetaPerigoC = c;
  }
  return vinhetaPerigoC;
}
/** celular deitado (a mesma consulta do css): combo e brado vão para a coluna da direita */
const TELA_DEITADA = "(max-height:500px) and (orientation:landscape)";
/** run em que o recorde de combo já foi anunciado (o brado "NOVO RECORDE!" sai uma vez por run) */
let recBatido: Run | null = null;
/** "NOVO RECORDE!" que caiu durante um anúncio do chefe: sai quando o anúncio termina (guarda a run, para não vazar para a próxima) */
let recPendente: Run | null = null;
/** degrau da sequência de abates (Sequência, Massacre, Carnificina, Aniquilação): mesmo lugar e animação do brado do combo */
export function bradoSequencia(nome: string, cor: string, nv: number) {
  brado(nome, 0, cor, nv >= 3 ? "1" : "0");
}
function brado(nome: string, m: number, cor?: string, g?: string) {
  const el = $("brado");
  if (!el) return;
  // com chefe e anúncio do golpe na tela o brado fica escondido: sem som também; o recorde espera o anúncio acabar
  const bc = document.body.classList;
  if (bc.contains("com-chefe") && bc.contains("com-anuncio")) {
    if (nome === "NOVO RECORDE!") recPendente = R;
    return;
  }
  el.textContent = nome;
  // logo abaixo do combo do jeito que ele está agora (com chefe, cadeia ou recorde o combo fica mais alto)
  const cb = $("combo");
  const poe = () => {
    el.style.top = cb && cb.classList.contains("vis") ? cb.offsetTop + cb.offsetHeight + 2 + "px" : "";
    el.style.right = "";
    // celular deitado: o brado fica na coluna da direita, acima dos botões de ação. Se não couber com 8 px de folga (tela mais
    // baixa, chips em duas linhas), ele sai da frente dos anéis e passa para a esquerda deles
    if (!matchMedia(TELA_DEITADA).matches) return;
    const bd = document.querySelector(".botoes-dir"),
      jg = $("jogo");
    if (!bd || !jg) return;
    const rb = bd.getBoundingClientRect(),
      rj = jg.getBoundingClientRect();
    if (el.offsetTop + el.offsetHeight > rb.top - rj.top - 8) el.style.right = Math.round(rj.right - rb.left + 8) + "px";
  };
  poe();
  requestAnimationFrame(poe); // o combo pode ganhar a linha do recorde neste mesmo quadro: mede de novo depois dela
  el.style.setProperty("--c", cor || COR_BRADO[m] || "#fff3c4");
  el.dataset.g = g || (m >= 100 ? "2" : m >= 50 ? "1" : "0");
  el.classList.remove("vis");
  void el.offsetWidth;
  el.classList.add("vis");
  if (!m) return; // a sequência de abates toca o próprio som
  som("degrau", Math.min(12, 2 + BRADOS.findIndex(b => b[0] === m) * 2));
  if (m >= 100) som("jackpot");
}
// soma do golpe grande: aparece quando a explosão termina, conta de 0 até o total em 0,7 s com notas subindo
let somaT0 = 0,
  somaAlvo = 0,
  somaDegrau = 0,
  somaFim = 0;
const NOME_SOMA: Partial<Record<FonteDano, string>> = { combinado: "Combinado", despertar: "Despertar", especial: "Especial" };
function passoSomaGolpe() {
  const g = J.somaG,
    el = $("somaGolpe");
  if (!el) return;
  if (g && !g.mostrado && (g.fechado || J.t - g.t > 0.4) && !(g.f === "despertar" && J.desp > 0)) {
    g.mostrado = true;
    if (g.alvos.size >= 3 && g.total >= 1) {
      somaAlvo = Math.round(g.total);
      somaT0 = performance.now();
      somaDegrau = 0;
      somaFim = somaT0 + 2400;
      el.innerHTML = `<b>0</b><small>${g.alvos.size} inimigos · ${NOME_SOMA[g.f] || ""}</small>`;
      el.dataset.g = g.alvos.size >= 25 ? "2" : g.alvos.size >= 10 ? "1" : "0";
      el.classList.remove("vis");
      void el.offsetWidth;
      el.classList.add("vis");
    }
  }
  if (somaAlvo) {
    const agora = performance.now(),
      k = Math.min(1, (agora - somaT0) / 700),
      v = Math.round(somaAlvo * (1 - Math.pow(1 - k, 3))),
      b = el.firstElementChild as HTMLElement | null;
    if (b) b.textContent = v.toLocaleString("pt-BR");
    const deg = Math.floor(k * 4);
    if (deg > somaDegrau) {
      somaDegrau = deg;
      som("degrau", deg * 2 + (el.dataset.g === "2" ? 3 : 0));
    }
    if (agora > somaFim) {
      somaAlvo = 0;
      el.classList.remove("vis");
    }
  }
}
// aura de poder do herói: cresce nos níveis 10, 20 e 30 (o jogador vê que a equipe está ficando forte)
// cor do elemento do 1º monstro, clareada (violeta e dourado ficam só para a raridade das skins); os degraus se distinguem
// pela forma: 1 = luz no chão, 2 = + halo, 3 = + três pontos orbitando
function corPoder() {
  const s = ativos()[0],
    c = s ? COR[elementoDe(s)] : "#9fe0ff";
  return tom(c, 0.35);
}
let tierPoder = 0;
function nivelPoder() {
  return J.nivel >= 30 ? 3 : J.nivel >= 20 ? 2 : J.nivel >= 10 ? 1 : 0;
}
function passoPoder() {
  const n = nivelPoder();
  if (n > tierPoder && J.t > 1) {
    const P = J.jogador,
      c = corPoder();
    anel(P.x, P.y, 40 + n * 12, c, 0.6);
    luzFlash(P.x, P.y, c, 80, 0.5);
    texto(P.x, P.y - 30, "Poder ↑", c, 15);
    particulas(P.x, P.y, c, 18, 90);
  }
  tierPoder = n;
}
function auraPoder(x: number, y: number) {
  const n = nivelPoder();
  if (!n || !J.cena) return;
  const c = corPoder(),
    pul = 0.5 + 0.5 * Math.sin(J.t * 2),
    r = 14;
  lg.globalCompositeOperation = "lighter";
  lg.globalAlpha = 0.16 * (0.8 + 0.2 * pul);
  lg.drawImage(bolhaCor(J.cena, c), x - r * 1.4, y + 6 - r * 0.45, r * 2.8, r * 0.9); // 1: luz no chão
  if (n >= 2) {
    lg.globalAlpha = 0.1 * (0.7 + 0.3 * pul);
    lg.drawImage(bolhaCor(J.cena, c), x - r, y - 12 - r, r * 2, r * 2); // 2: halo no corpo
  }
  lg.globalAlpha = 1;
  lg.globalCompositeOperation = "source-over";
  if (n >= 3) {
    // 3: três pontos orbitando devagar em volta do herói (atrás dele ficam mais apagados)
    lg.fillStyle = c;
    for (let i = 0; i < 3; i++) {
      const a = J.t * 1.4 + (i * Math.PI * 2) / 3;
      lg.globalAlpha = Math.sin(a) > 0 ? 0.95 : 0.5;
      lg.fillRect(Math.round(x + Math.cos(a) * 11), Math.round(y - 4 + Math.sin(a) * 4), 1, 1);
    }
    lg.globalAlpha = 1;
  }
}
// moeda voando até o contador de Essência (a recompensa "entra" no placar)
let voando = 0;
export function moedaVoa(wx: number, wy: number) {
  if (voando >= 8 || efeitosReduzidos()) return;
  const alvo = $("essHud"),
    jogo = $("jogo");
  if (!alvo || !jogo || !alvo.offsetWidth) return;
  const r = cv.getBoundingClientRect(),
    a = alvo.getBoundingClientRect(),
    jg = jogo.getBoundingClientRect(),
    x = r.left + (wx - ((J.camX ?? wx) - VW / 2)) * S - jg.left,
    y = r.top + (wy - ((J.camY ?? wy) - VH / 2)) * S - jg.top,
    m = document.createElement("i");
  m.className = "moeda-voa";
  m.style.left = x + "px";
  m.style.top = y + "px";
  jogo.appendChild(m);
  voando++;
  requestAnimationFrame(() => {
    m.style.transform = `translate(${a.left + a.width / 2 - jg.left - x}px, ${a.top + a.height / 2 - jg.top - y}px) scale(.55)`;
  });
  setTimeout(() => {
    m.remove();
    voando--;
  }, 560);
}
export let comboAnt = 0;
let cadAnt = "";
export let hudQuadro = 0;
export function hud() {
  if (SIM.ativo) return;
  if ((hudQuadro = (hudQuadro + 1) % 3) !== 0 && !pausado) return; // 20 vezes por segundo bastam: mexer na página todo quadro custava ~5% da lógica
  {
    const ev = R.essenciaRun + Math.floor((R.abatesPeso ?? R.abates) / 15),
      el = $("essHud");
    // o contador gira até o valor novo (como a máquina de moedas), em vez de pular de uma vez
    if (el && el._v !== ev) {
      const at = el._v ?? ev,
        nv = ev > at ? Math.min(ev, at + Math.max(1, Math.ceil((ev - at) * 0.3))) : ev;
      el._v = nv;
      el.textContent = String(nv);
      el.classList.remove("pop");
      void el.offsetWidth;
      el.classList.add("pop");
    }
  }
  const rest = Math.max(0, MAPA_SEG - J.t);
  $("tempo").textContent = J.chefeFeito ? "Chefe!" : `${Math.floor(rest / 60)}:${String(Math.floor(rest % 60)).padStart(2, "0")}`;
  $("tempo")!.classList.toggle("urgente", !J.chefeFeito && rest <= 10); // os 10 s antes do chefe: o relógio pulsa em vermelho
  $("barVida").style.width = `${Math.max(0, (J.vida / J.vidaMax) * 100)}%`;
  $("barEscudo").style.width = `${Math.min(100, (J.escudo / J.vidaMax) * 100)}%`;
  $("barXp").style.width = `${(J.xp / J.xpProx) * 100}%`;
  if (J.pulsoXp > 0) {
    J.pulsoXp -= 0.24;
    $("barXp").parentElement.classList.toggle("pulso", J.pulsoXp > 0);
  }
  // nível guardado (espera entre telas nos mapas 1-3): a barra fica dourada até a tela abrir, para não pegar de surpresa
  $("barXp")!.parentElement!.classList.toggle("guardado", J.niveisPend > 0);
  $("barXp")!.parentElement!.classList.toggle("quase", J.xp / J.xpProx > 0.85); // perto do nível: a barra brilha mais
  // nível à vista: selo "Nv 7" ao lado da barra e "+2" quando há níveis guardados esperando a tela
  {
    const pend = J.niveisPend || 0,
      nv = `Nv ${Math.max(1, J.nivel - pend)}`,
      g = pend > 0 ? `+${pend}` : "",
      eNv = $("nvHud"),
      eG = $("nvGuard");
    if (eNv && eNv.textContent !== nv) eNv.textContent = nv;
    if (eG && eG.textContent !== g) eG.textContent = g;
  }
  $("btnUlt").classList.toggle("pronto", J.ult >= 100 && J.desp <= 0);
  {
    const b = $("btnBolsa");
    if (b) {
      const u = itemUsavelAgora();
      if (b._u !== u) {
        b._u = u;
        b.classList.toggle("util", u);
      }
    }
  }
  const cb2 = $("btnComb"),
    tc = tipoCombinado();
  $("combNome").textContent = J.comb > 0 ? Math.ceil(J.comb) + " s" : tc.nome;
  cb2.title = tc.nome;
  cb2.classList.toggle("pronto", J.comb <= 0);
  cb2!.classList.toggle("carregado", J.comb <= 0 && !!J.cadeiaReac && reacoesNaCadeia() >= 2); // Detonação vale a pena agora
  // recarga em anel (conic-gradient no css): --p vai de 0 a 1; pronto, o anel some e o botão dá um estouro só
  anelRecarga("btnUlt", J.desp > 0 ? J.desp / D.despertar.duracao_seg : Math.min(100, J.ult) / 100);
  anelRecarga("btnComb", J.comb > 0 ? 1 - J.comb / D.combinado_regras.recarga_seg : 1);
  anelRecarga("btnEsq", J.dashCd > 0 ? 1 - J.dashCd / D.esquiva.recarga_seg : 1);
  $("btnEsq")!.classList.toggle("cheio", J.dashCd <= 0);
  // faixa fixa do chefe (ou mini) logo abaixo do HUD: combo, brado e queda do combo descem para baixo dela
  {
    const temChefe = !!((J.chefeVivo && J.chefeVivo.hp > 0) || J.inimigos.some(e => e.mini && e.hp > 0)),
      bc = document.body.classList;
    if (bc.contains("com-chefe") !== temChefe) bc.toggle("com-chefe", temChefe);
    // anúncio do golpe na tela: com chefe, o brado (prêmio) se esconde para o aviso (perigo) ler sozinho
    if (bc.contains("com-anuncio") !== !!J.anuncio) bc.toggle("com-anuncio", !!J.anuncio);
    if (recPendente && !J.anuncio) {
      const r = recPendente;
      recPendente = null;
      if (r === R) brado("NOVO RECORDE!", 150);
    }
  }
  const cb = $("combo"),
    cad = J.cadeiaReac ? cadeiaReacao() : 1,
    vidaF = J.vida / Math.max(1, J.vidaMax),
    furia = SIN.furia && vidaF < 0.6 ? ` · Fúria +${Math.round(Math.min(40, 70 * (1 - vidaF)))}%` : "",
    txtCad =
      cad > 1 || furia
        ? `<span class="cadeia">${cad > 1 ? `Reações ×${cad.toFixed(2).replace(/0$/, "").replace(".", ",")}` : ""}${cad > 1 ? furia : furia.slice(3)}</span>`
        : "";
  // quase-lá: passando de 80% do recorde de combo (de runs anteriores), o alvo aparece; ao bater, brado uma vez por run
  const recC = META.recordeCombo || 0,
    txtRecC = recC >= 20 && J.combo >= recC * 0.8 && J.combo <= recC ? ` · <span class="rec">recorde ${recC}</span>` : "";
  if (J.combo >= 5 || txtCad) {
    cb.classList.add("vis");
    if (J.combo !== comboAnt || txtCad !== cadAnt) {
      cadAnt = txtCad;
      // o número é um elemento novo a cada abate: a animação "tic" roda sozinha e o combo pipoca a cada golpe
      cb.innerHTML =
        (J.combo >= 5
          ? `<span class="rot">Combo</span> <b class="num">${J.combo}</b><small>+${Math.round(Math.min(D.combo.xp_max, (J.combo / 10) * D.combo.xp_por_10) * 100)}% XP${txtRecC}</small>`
          : "") + txtCad;
      cb!.style.setProperty("--k", Math.min(1, J.combo / 150).toFixed(3)); // cresce aos poucos até o combo 150
      for (const [m, nome] of BRADOS) if (comboAnt < m && J.combo >= m) brado(nome, m);
      if (recC >= 20 && J.combo > recC && recBatido !== R) {
        recBatido = R; // depois dos brados de marca: se os dois caem no mesmo golpe, o recorde é o que fica na tela
        brado("NOVO RECORDE!", 150);
      }
      cb!.dataset.n = J.combo >= 100 ? "3" : J.combo >= 50 ? "2" : J.combo >= 25 ? "1" : "0"; // o combo cresce em cor e tamanho
      if (J.combo !== comboAnt && J.combo >= 10 && J.combo % (J.combo >= 50 ? 5 : 10) === 0) {
        cb.classList.remove("pop");
        void cb.offsetWidth;
        cb.classList.add("pop");
      }
    }
    // relógio do combo: a linha embaixo encolhe até zerar (a janela de 2,5 s fica visível)
    if (J.combo >= 5) cb!.style.setProperty("--t", (Math.max(0, J.comboT) / D.combo.janela_seg).toFixed(2));
  } else cb.classList.remove("vis");
  // o topo da tela esquenta com o combo (dourado, laranja, magenta) e esfria quando ele cai. Só o topo: as bordas são do
  // perigo (vida baixa, contato) e o centro é do prêmio; com vida abaixo de 30% o brilho some para o aviso de perigo ler sozinho
  {
    const f = $("febre"),
      n = vidaF < 0.3 ? "0" : J.combo >= 100 ? "3" : J.combo >= 50 ? "2" : J.combo >= 25 ? "1" : "0";
    if (f && f.dataset.n !== n) f.dataset.n = n;
  }
  // o combo quebrou: o número cai e mostra até onde chegou (e se foi o melhor da run)
  if (comboAnt >= 20 && J.combo < comboAnt && J.combo <= 1) {
    const el = $("comboFim");
    if (el) {
      el.innerHTML = `<span class="rot">Combo</span> ${comboAnt}${comboAnt >= J.comboMax && comboAnt >= 25 ? "<small>melhor da run!</small>" : ""}`;
      el.classList.remove("cai");
      void el.offsetWidth;
      el.classList.add("cai");
    }
  }
  comboAnt = J.combo;
  passoSomaGolpe();
  passoPoder();
  R.selos.forEach((s, i) => {
    const el = document.getElementById("cd" + i);
    if (el) el.style.height = s.trocaCd > 0 ? `${(s.trocaCd / 15) * 100}%` : "0";
  });
}
// artes de quem está na equipe e no ninho: baixadas assim que eles entram (evolução e troca já encontram a arte pronta)
export function preCarregarEquipe() {
  if (SIM.ativo || !MANIFESTO || !R) return;
  const ids = new Set<string>();
  R.selos.forEach(s => s.mon && ids.add(s.mon.id));
  (R.ninho || []).forEach(o => ids.add(o.id));
  const nomes: string[] = [];
  for (const id of ids) {
    const l = LINHA[id];
    if (!l) continue;
    const pasta = l.ancestral ? "arte/lendarios/" : `arte/monstros/${l.elemento}/`;
    nomes.push(...artesQue(n => n.startsWith(pasta + id + "__")));
  }
  preCarregar(nomes);
}
// retrato montado antes da arte chegar (skins Épica e Lendária carregam depois): tenta de novo até a arte aparecer
let tRetrato = 0,
  tentRetrato = 0;
export function desenharEquipe() {
  if (SIM.ativo) return;
  preCarregarEquipe();
  const box = $("equipe");
  box.innerHTML = "";
  clearTimeout(tRetrato);
  const semArte = R.selos.some(s => s.mon && !arteMonstro(s.mon.id, est(s), ramoAtual(s)!, s.mon.rar));
  if (semArte && MANIFESTO && tentRetrato++ < 20)
    tRetrato = window.setTimeout(() => {
      if (J && !J.fim) desenharEquipe();
    }, 400);
  else if (!semArte) tentRetrato = 0;
  R.selos.forEach((s, i) => {
    const b = document.createElement("button");
    b.className = "retrato" + (s.mon ? "" : " vazio");
    b.setAttribute("aria-label", `Selo ${i + 1}`);
    if (s.mon) {
      const c = document.createElement("canvas");
      c.className = "mini";
      const spr = spriteUI(spriteSelo(s));
      c.width = spr.width;
      c.height = spr.height;
      c.getContext("2d")!.drawImage(spr, 0, 0);
      if (spr.hi === undefined && spr !== spriteSelo(s)) c.style.imageRendering = "auto";
      if (spr !== spriteSelo(s)) c.style.imageRendering = "auto";
      b.appendChild(c);
      b.style.borderColor = COR[elementoDe(s)];
      const sk = rarArte(s.mon.rar);
      if (sk !== "base") b.classList.add("skin-" + sk); // retrato com o brilho da skin especial
      b.insertAdjacentHTML(
        "beforeend",
        `${nomeForma(s)}<br>nv ${s.nivel}<div class="cd" id="cd${i}" style="height:0; top:auto; bottom:0"></div>`
      );
    } else b.insertAdjacentHTML("beforeend", `<div style="height:38px;line-height:38px">vazio</div>Selo ${i + 1}`);
    // no toque, a troca abre com toque longo: os retratos ficam onde o polegar começa a andar, e um toque rápido pausava o jogo sem querer
    // (notebook com tela de toque: o mouse continua abrindo com clique; só o dedo precisa do toque longo)
    let tm = 0,
      dedo = false;
    const soltar = () => clearTimeout(tm);
    b.onpointerdown = ev => {
      dedo = ev.pointerType === "touch";
      soltar();
      if (dedo)
        tm = window.setTimeout(() => {
          if (!pausado && J && !J.fim) abrirEquipe(i);
        }, 400);
    };
    b.onpointerup = b.onpointercancel = b.onpointerleave = soltar;
    b.onclick = () => {
      if (!dedo && !pausado && J && !J.fim) abrirEquipe(i);
    };
    box.appendChild(b);
  });
}
export function desenharNinho() {
  if (SIM.ativo) return;
  const box = $("ninho");
  if (!R) {
    box.innerHTML = "";
    box!.dataset.k = "";
    return;
  }
  const anc = R.ancestral && R.ancestral.estado === "chocando";
  // o mesmo ninho (mesmos ovos): só as barras de progresso mudam; não recria os canvas a cada segundo
  const bx = box!,
    A0 = R.ancestral!;
  const chave = (anc ? "a" + A0.id : "") + "|" + R.ninho.map(o => o.id + o.rar).join(",");
  const barras = bx.querySelectorAll<HTMLElement>(".ovo i > b");
  if (bx.dataset.k === chave && barras.length === R.ninho.length + (anc ? 1 : 0)) {
    let i = 0;
    if (anc) barras[i++].style.width = `${Math.min(100, ((A0.prog ?? 0) / A0.alvo) * 100)}%`;
    for (const o of R.ninho) barras[i++].style.width = `${Math.min(100, (o.prog / o.alvo) * 100)}%`;
    return;
  }
  bx.dataset.k = chave;
  box.innerHTML = R.ninho.length || anc ? "Ninho" : "";
  if (anc) {
    const A = R.ancestral,
      d = document.createElement("div");
    d.className = "ovo anc";
    d.title = LINHA[A.id].ovo;
    const c = document.createElement("canvas");
    c.className = "mini";
    const s = spriteOvo(A.el, "lendario");
    c.width = s.width;
    c.height = s.height;
    c.getContext("2d")!.drawImage(s, 0, 0);
    d.appendChild(c);
    d.insertAdjacentHTML("beforeend", `<i><b style="width:${Math.min(100, (A.prog / A.alvo) * 100)}%;background:#ffd34a"></b></i>`);
    box.appendChild(d);
  }
  R.ninho.forEach(o => {
    const d = document.createElement("div");
    d.className = "ovo";
    const c = document.createElement("canvas");
    c.className = "mini";
    const s = spriteOvo(LINHA[o.id].elemento, o.rar);
    c.width = s.width;
    c.height = s.height;
    c.getContext("2d")!.drawImage(s, 0, 0);
    d.appendChild(c);
    d.insertAdjacentHTML("beforeend", `<i><b style="width:${Math.min(100, (o.prog / o.alvo) * 100)}%"></b></i>`);
    box.appendChild(d);
  });
}
export let toastT: number | null = null;
// avisos fazem fila: cada um fica pelo menos 1,8 s (antes o segundo apagava o primeiro no mesmo quadro)
const filaToast: { h: string; t: number }[] = [];
let toastAte = 0;
/** @param prio aviso que não pode se perder (Códice, regra de sinergia): entra na frente da fila */
export function toast(h: string, prio?: boolean) {
  if (SIM.ativo) return;
  if (performance.now() < toastAte || filaToast.length) {
    if (filaToast.some(x => x.h === h) || toastAtual === h) return;
    if (prio) filaToast.unshift({ h, t: performance.now() });
    else if (filaToast.length < 4) filaToast.push({ h, t: performance.now() });
    return;
  }
  mostrarToast(h);
}
/** a fila começa vazia em cada mapa (aviso velho de outro mapa não aparece depois) */
export function limparToasts() {
  filaToast.length = 0;
}
let toastAtual = "";
function mostrarToast(h: string) {
  toastAtual = h;
  const t = $("toast")!;
  t.innerHTML = h;
  t.classList.add("vis");
  toastAte = performance.now() + 1800;
  clearTimeout(toastT);
  toastT = setTimeout(() => {
    while (filaToast.length && performance.now() - filaToast[0].t > 7000) filaToast.shift(); // aviso que esperou demais perde a vez
    const prox = filaToast.shift();
    if (prox) mostrarToast(prox.h);
    else t.classList.remove("vis");
  }, 2400);
}

/** troca o chão do mapa (quem monta o piso é o cenário) */
export function defChao(v: AindaSemTipo) {
  return (chao = v);
}
