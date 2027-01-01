// Elementar · Ira dos Reinos: juramentos que deixam a run mais difícil em troca de mais Essência no fim (no molde do Pacto
// de Punição do Hades). Abre depois da primeira Jornada vencida, na Mesa dos Juramentos (botão na tela da Aliança).
// Cada nível de juramento soma pontos de Ira; a Ira multiplica a Essência do fim da run. O recorde de Ira vencida fica
// guardado por Guardião da Era (META.ira.rec).
//
// Com a Mesa vazia nada muda: a run não ganha campo novo, nenhum número é sorteado e a partida sai idêntica.
// Os juramentos de inimigo entram em R.mods (os mesmos modificadores do Presságio e das Cartas Proibidas), com teto
// somado com eles e pela metade no Abismo, onde a dificuldade já cresce sozinha.
import "./08j_elementais.js"; // ordem de carga: o módulo anterior primeiro (docs/ARQUITETURA.md)
import { $, gravar, J, META, R, SIM, som, UNIV } from "./01_nucleo.js";
import { JORNADA } from "./02_combate.js";
import { mostrarCartas } from "./03_progressao.js";
import { toast } from "./10_desenho.js";

export interface Juramento {
  id: string;
  nome: string;
  /** nível máximo */
  max: number;
  /** pontos de Ira por nível. Calibrados pelo robô (48 sementes, 9 mapas, tabela em docs/METAS.md): Horda, Couro, Passo e Ferida
   * no nível 1 tiraram 21 pontos de vitória do robô com critério; com Ferida no nível 2, 31. A Ferida vale 2 por nível e o resto 1,
   * ~5 pontos de vitória por ponto de Ira. Isolados, no nível 1, os efeitos ficam no ruído de 48 partidas; a Escolha Estreita não
   * mostrou efeito e vale 1 */
  pts: number;
  /** modificadores de R.mods por nível */
  mods?: Record<string, number>;
  txt: (nv: number) => string;
}
export const JURAMENTOS: Juramento[] = [
  // mais inimigos sozinho não pesa: mais abates dão mais experiência, e o robô com critério vencia mais (+9 pontos, 48 sementes).
  // A experiência por inimigo cai junto, para a horda maior ser só mais pressão
  {
    id: "horda",
    nome: "Horda Voraz",
    max: 3,
    pts: 1,
    mods: { horda: 0.15, xp: -0.1 },
    txt: nv => `Hordas ${15 * nv}% maiores e ${10 * nv}% menos experiência.`
  },
  {
    id: "couro",
    nome: "Couro Grosso",
    max: 3,
    pts: 1,
    mods: { inimigoVida: 0.12 },
    txt: nv => `Inimigos comuns com +${12 * nv}% de vida.`
  },
  { id: "passo", nome: "Passo Rápido", max: 2, pts: 1, mods: { inimigoVel: 0.1 }, txt: nv => `Inimigos comuns ${10 * nv}% mais rápidos.` },
  { id: "ferida", nome: "Ferida Aberta", max: 3, pts: 2, mods: { danoRec: 0.2 }, txt: nv => `Você recebe ${20 * nv}% mais dano.` },
  // Portais Avarentos saiu: nas duas versões medidas (sem Cura total e Ovo Raro; depois sem Relíquia e Recrutar) o robô do acaso
  // venceu mais (+17 e +16 pontos, 48 sementes) e o critério não perdeu nada. Um save com ele na Mesa só o ignora
  { id: "estreita", nome: "Escolha Estreita", max: 1, pts: 1, txt: () => "Uma carta a menos em cada tela de nível." },
  {
    id: "furia",
    nome: "Guardião Implacável",
    max: 1,
    pts: 1,
    txt: () => "Os Guardiões da Era entram na 2ª fase aos 70% da vida (não aos 50%)."
  }
];
/** Essência a mais por ponto de Ira; o teto de pontos é a Mesa inteira (todos os juramentos no máximo) */
export const IRA_BONUS = 0.1,
  IRA_TETO_PTS = JURAMENTOS.reduce((t, j) => t + j.max * j.pts, 0);
/** teto do prêmio somado: Jornada vencida (×1,5) vezes a Ira não passa disto */
export const IRA_TETO_ESS = 3;
/** teto do prêmio da Ira quando a equipe cai */
export const IRA_TETO_QUEDA = 1.5;
/** teto de cada modificador de inimigo somando Ira, Presságio e Cartas Proibidas (a parte da Ira é a que cede) */
const TETO_MOD: Record<string, number> = { horda: 1, inimigoVida: 0.8, inimigoVel: 0.4, danoRec: 0.9 };

const selMesa = (): Record<string, number> => {
  META.ira = META.ira || { sel: {}, rec: {} };
  META.ira.sel = META.ira.sel || {};
  META.ira.rec = META.ira.rec || {};
  return META.ira.sel;
};
/** a Mesa abre depois da primeira Jornada vencida */
export const iraAberta = () => (META.jornadas || 0) >= 1;
/** nível de um juramento na run em andamento */
export function iraNv(id: string) {
  return (R && R.ira && R.ira.sel[id]) || 0;
}
export function pontosIra(sel: Record<string, number>) {
  return JURAMENTOS.reduce((t, j) => t + Math.max(0, Math.min(j.max, Math.floor(sel[j.id] || 0))) * j.pts, 0);
}
/** chamada por novaRun: a run leva os juramentos da Mesa (nada, com a Mesa vazia) */
export function comecarIra() {
  if (!META.ira || !(iraAberta() || SIM.ativo)) return;
  const sel: Record<string, number> = {};
  for (const j of JURAMENTOS) {
    const nv = Math.max(0, Math.min(j.max, Math.floor(META.ira.sel[j.id] || 0)));
    if (nv) sel[j.id] = nv;
  }
  const pts = pontosIra(sel);
  if (!pts) return;
  R.ira = { sel, pts };
  ajustarIra();
}
/** quanto os juramentos de inimigo pesam em cada mapa: leves no começo (a equipe ainda é pequena e a Ira dobrava as mortes nos
 * mapas 1-2; o mapa 1 leva só um quarto), inteiros no meio, mais fortes no fim da Jornada (a vida mínima nos mapas 7-9 ficava em 70%) e pela metade no Abismo */
export function rampaIra() {
  const p = R.profundidade;
  if (p >= JORNADA || R.ciclo > 0) return 0.5;
  return p === 0 ? 0.25 : p === 1 ? 0.5 : p === 2 ? 0.75 : p <= 5 ? 1 : 1.3;
}
// parte da Ira em R.mods: refeita no começo de cada mapa e depois de cada somarMods (Presságio, Carta Proibida), sempre pela
// diferença entre o que ela deve valer agora e o que já pôs. Chamar de novo não muda nada (vale também para a run continuada)
export function ajustarIra() {
  if (!R || !R.ira) return;
  const quer: Record<string, number> = {},
    f = rampaIra();
  for (const j of JURAMENTOS) {
    const nv = R.ira.sel[j.id] || 0;
    if (nv && j.mods) for (const k in j.mods) quer[k] = (quer[k] || 0) + j.mods[k] * nv * f;
  }
  R.mods = R.mods || {};
  const ja = (R.iraAplic = R.iraAplic || {});
  for (const k of new Set([...Object.keys(quer), ...Object.keys(ja)])) {
    const outros = (R.mods[k] || 0) - (ja[k] || 0),
      q = quer[k] || 0,
      // penalidade (valor positivo em modificador de inimigo) cede ao teto; um corte (experiência menor) entra inteiro
      alvo = q <= 0 ? q : Math.max(0, Math.min(q, (TETO_MOD[k] ?? Infinity) - Math.max(0, outros))),
      d = alvo - (ja[k] || 0);
    if (Math.abs(d) < 1e-9) continue;
    R.mods[k] = outros + alvo;
    ja[k] = alvo;
  }
}
/** multiplicador de Essência da Ira: na queda, e com a Jornada vencida (aí o total com o +50% para em ×3) */
export function multIraDe(pts: number, venceu: boolean) {
  // run perdida: no máximo o ×1,5 de quem vence a Jornada sem Ira (jurar tudo e cair cedo não vira atalho de Essência)
  return Math.min(1 + IRA_BONUS * Math.min(pts, IRA_TETO_PTS), venceu ? IRA_TETO_ESS / 1.5 : IRA_TETO_QUEDA);
}
/** multiplicador de Essência do fim da run (1 sem Ira) */
export function multIra() {
  if (!R || !R.ira || !R.ira.pts) return 1;
  return multIraDe(R.ira.pts, !!(R.vitoria || R.abismo));
}
/** run de teste do moderador: não leva os juramentos da Mesa */
export function desfazerIra() {
  if (!R || !R.ira) return;
  for (const k in R.iraAplic || {})
    if (R.mods) {
      R.mods[k] = (R.mods[k] || 0) - R.iraAplic![k];
      if (Math.abs(R.mods[k]) < 1e-9) delete R.mods[k];
    }
  delete R.ira;
  delete R.iraAplic;
}
const num = (x: number) =>
  x
    .toFixed(2)
    .replace(/\.?0+$/, "")
    .replace(".", ",");
/** linha da tela de fim ("" sem Ira) */
export function textoIra() {
  if (!R || !R.ira || !R.ira.pts) return "";
  return ` <span class="ira-fim">Ira ${R.ira.pts} jurada.</span>`;
}
/** cartas por tela de nível (Escolha Estreita tira uma) */
export const cartasPorTela = () => 3 - (iraNv("estreita") ? 1 : 0);
/** vida em que o chefe entra na 2ª fase */
export function limiarFase2(e: Inimigo) {
  return e.eraChefe && iraNv("furia") ? 0.7 : 0.5;
}
/** Guardião da Era vencido: guarda o recorde de Ira vencida contra ele */
export function iraGuardiao() {
  if (!R || !R.ira || !R.ira.pts || R.teste || !J) return;
  const era = UNIV[R.universo] && UNIV[R.universo].era;
  if (!era) return;
  selMesa();
  const rec = META.ira!.rec;
  if (R.ira.pts > (rec[era] || 0)) {
    rec[era] = R.ira.pts;
    if (!SIM.ativo) toast(`Recorde de Ira contra ${D.eras[era].guardiao}: <b>${R.ira.pts}</b>`);
  }
}
// ================================================================ Mesa dos Juramentos (antes da run)
/** a Mesa abriu e o jogador ainda não entrou nela (selo "novo" no botão e linha na tela de fim). Save de antes do selo com
 * juramento ou recorde de Ira já conta como visitado */
export function mesaNova() {
  if (!iraAberta() || META.mesaVista) return false;
  const ira = META.ira;
  return !(ira && (Object.keys(ira.sel || {}).length || Object.keys(ira.rec || {}).length));
}
/** botão da tela da Aliança; voltar redesenha a tela de onde veio. Sem destino, vai para o rodapé (no celular deitado a Aliança
 * o põe ao lado da roda, à vista sem rolar) */
export function botaoMesa(voltar: () => void, destino?: HTMLElement | null) {
  if (!iraAberta()) return;
  const pts = pontosIra(selMesa()),
    b = document.createElement("button");
  b.className = "botao sec ira-botao" + (mesaNova() ? " nova" : "");
  b.innerHTML = `Mesa dos Juramentos${pts ? ` · <b>Ira ${pts}</b>` : ""}`;
  b.onclick = () => telaMesa(voltar);
  (destino || $("cartasRodape")!).appendChild(b);
}
export function telaMesa(voltar: () => void) {
  const sel = selMesa();
  if (!META.mesaVista) {
    META.mesaVista = true; // o selo "novo" sai na primeira visita
    gravar();
  }
  for (const k in sel) if (!JURAMENTOS.some(j => j.id === k)) delete sel[k]; // juramento que saiu do jogo
  mostrarCartas(
    "Mesa dos Juramentos",
    // curto (no celular deitado, 2 linhas): a regra do prêmio fica inteira; o teto somado com o Presságio e as Cartas Proibidas é
    // detalhe de equilíbrio e não entra aqui
    `Cada juramento endurece a run; cada ponto de Ira dá <b>+${Math.round(IRA_BONUS * 100)}% de Essência</b>: até ×${num(multIraDe(IRA_TETO_PTS, false))} se a equipe cair, até ×${num(multIraDe(IRA_TETO_PTS, true) * 1.5)} no total ao vencer a Jornada. Crescem mapa a mapa.`,
    []
  );
  const box = $("cartas")!;
  box.className = "cartas mesa-ira";
  const render = () => {
    const pts = pontosIra(sel);
    const linhas = JURAMENTOS.map(j => {
      const nv = Math.min(j.max, sel[j.id] || 0);
      let pips = "";
      for (let i = 1; i <= j.max; i++) pips += `<i class="${i <= nv ? "tem" : ""}"></i>`;
      return `<div class="ira-linha${nv ? " ativa" : ""}" data-id="${j.id}">
        <button class="ira-menos" aria-label="Menos ${j.nome}"${nv ? "" : " disabled"}>−</button>
        <div class="ira-nome"><b>${j.nome}${j.pts > 1 ? ` <span class="ira-pts">${j.pts} de Ira por nível</span>` : ""}</b><small>${j.txt(nv || 1)}</small></div>
        <span class="ira-pips">${pips}</span>
        <button class="ira-mais" aria-label="Mais ${j.nome}"${nv < j.max ? "" : " disabled"}>+</button>
      </div>`;
    }).join("");
    const rec = META.ira!.rec,
      recs = D.eras_ordem
        .filter((id, i) => i < Math.ceil(JORNADA / 3) || rec[id])
        .map(id => `<span>${D.eras[id].guardiao}: <b>${rec[id] || 0}</b></span>`)
        .join("");
    box.innerHTML = `${linhas}<div class="ira-recordes"><small>Recorde de Ira vencida por Guardião</small>${recs}</div>`;
    box.querySelectorAll(".ira-linha").forEach(el => {
      const id = (el as HTMLElement).dataset.id!,
        j = JURAMENTOS.find(x => x.id === id)!;
      (el.querySelector(".ira-menos") as HTMLButtonElement).onclick = () => {
        sel[id] = Math.max(0, (sel[id] || 0) - 1);
        if (!sel[id]) delete sel[id];
        som("tic");
        render();
      };
      (el.querySelector(".ira-mais") as HTMLButtonElement).onclick = () => {
        sel[id] = Math.min(j.max, (sel[id] || 0) + 1);
        som("tic");
        render();
      };
    });
    const rod = $("cartasRodape")!;
    // total e Jurar ficam no rodapé, à vista (em 900×600 a linha do total ficava abaixo da dobra)
    rod.innerHTML = `<div class="ira-total"><b>Ira ${pts}</b> · Essência ×${num(multIraDe(pts, false))} · ao vencer a Jornada, ×${num(multIraDe(pts, true) * 1.5)} no total</div>`;
    const ok = document.createElement("button");
    ok.className = "botao";
    ok.textContent = pts ? `Jurar (Ira ${pts})` : "Voltar sem juramentos";
    ok.onclick = () => {
      gravar();
      voltar();
    };
    rod.appendChild(ok);
    if (pts) {
      const z = document.createElement("button");
      z.className = "botao sec";
      z.textContent = "Desfazer todos";
      z.onclick = () => {
        for (const k in sel) delete sel[k];
        render();
      };
      rod.appendChild(z);
    }
  };
  render();
}
