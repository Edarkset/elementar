// Elementar · save: versão, migração e conferência na leitura. Mapa dos módulos: docs/ARQUITETURA.md
//
// O texto do save vem do localStorage (navegador) ou de um arquivo (computador/Steam) e pode estar velho, cortado ou mexido à mão.
// Antes, ele entrava direto em META e na run salva: um campo com tipo errado ou um monstro que não existe mais travava o menu
// ou o Pacto. Agora cada campo é conferido aqui:
//  - texto ilegível: o jogo começa do zero, mas o texto original é guardado à parte (não é sobrescrito no próximo gravar);
//  - campo com tipo errado: some, e o jogo usa o valor padrão daquele campo (o resto do progresso fica);
//  - id que o conteúdo não tem mais (monstro, Lenda, deus, talismã): sai da lista;
//  - run salva que não dá para continuar: é descartada; o progresso permanente fica.
// Campos que esta versão não conhece são mantidos como estão: um save de uma versão mais nova não perde nada ao passar por aqui.
//
// Este módulo não importa nada do jogo e não sorteia nada (não muda a partida): recebe o catálogo do conteúdo e devolve o save
// conferido. Por isso é testado direto no Node (testes/save.js). Os tipos Catalogo e SaveLido estão em src/tipos.d.ts.

/** versão do formato gravado; suba e escreva a migração em MIGRACOES quando o formato mudar */
export const VERSAO_SAVE = 2;

type Obj = Record<string, unknown>;

/** catálogo a partir do conteúdo (D). Monstros são as linhas e também os Dragões Ancestrais (os mesmos que LINHA conhece).
 * O jogo (01_nucleo) e o teste (testes/save.js) usam esta mesma função: os dois não podem divergir. */
export function catalogoDe(
  d: Pick<Dados, "linhas" | "ancestrais" | "universos" | "lendas" | "panteao" | "poderes" | "elementos" | "eras">
): Catalogo {
  return {
    linhas: new Set([...d.linhas, ...(d.ancestrais || [])].map(l => l.id)),
    ramos: new Map([...d.linhas, ...(d.ancestrais || [])].map(l => [l.id, ((l as { ramos?: unknown[] }).ramos || []).length])),
    universos: new Set(d.universos.map(u => u.id)),
    lendas: new Set(d.lendas.map(l => l.universo)),
    deuses: new Set(d.panteao.map(g => g.id)),
    talismas: new Set(Object.keys(d.poderes.talismas)),
    elementos: new Set(Object.keys(d.elementos)),
    eras: new Set(Object.keys(d.eras))
  };
}

/** raridades que um monstro pode ter (as chaves de RAR_BONUS em 01_nucleo) */
const RARIDADES_MONSTRO: ReadonlySet<string> = new Set(["comum", "incomum", "raro", "epico", "lendario"]);
/** maior save aceito: um de verdade tem poucos KB, e texto gigante estouraria a cota do navegador */
export const LIMITE_SAVE = 4 * 1024 * 1024;
/** cópias dos saves originais que precisaram de correção: a primeira de todas e as duas mais recentes (sem repetir).
 * Cópia maior que 512 KB não é guardada: encheria o espaço do save de verdade. */
export function juntarRecuperacao(guardado: string | null | undefined, texto: string, quando: string): string {
  if (texto.length > 512 * 1024) texto = texto.slice(0, 512 * 1024);
  let lista: { quando: string; texto: string }[] = [];
  if (guardado)
    try {
      const v: unknown = JSON.parse(guardado);
      if (Array.isArray(v)) lista = v.filter((e): e is { quando: string; texto: string } => ehObj(e) && typeof e.texto === "string");
      else lista = [{ quando: "?", texto: guardado }];
    } catch (e) {
      lista = [{ quando: "?", texto: guardado }];
    }
  if (!lista.some(e => e.texto === texto)) lista.push({ quando, texto });
  if (lista.length > 3) lista = [lista[0], ...lista.slice(-2)];
  return JSON.stringify(lista);
}

const ehObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const ehNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const ehNumNaoNeg = (v: unknown): v is number => ehNum(v) && v >= 0;

// Migrações: MIGRACOES[n] leva um save da versão n para a n + 1. Saves sem número de versão são a versão 0,
// que tem o mesmo formato da 1 (a versão passou a ser gravada a partir da 1).
// 1 → 2: a Ira dos Reinos (meta.ira e run.ira). Um save da versão 1 não tem Ira, e a falta dela é o padrão do jogo (Mesa vazia,
// run sem juramentos): nada a converter. A versão sobe para que um jogo mais velho avise que o save é de uma versão mais nova.
const MIGRACOES: ((s: Obj) => Obj)[] = [s => s, s => s];

/** lê o texto gravado e devolve o save conferido */
export function lerTextoSave(texto: string | null | undefined, cat: Catalogo): SaveLido {
  const avisos: string[] = [];
  if (!texto) return { meta: {}, run: null, avisos, ilegivel: false };
  if (texto.length > LIMITE_SAVE) return { meta: {}, run: null, avisos: ["o save é grande demais para ser de verdade"], ilegivel: true };
  let bruto: unknown;
  try {
    // "__proto__", "constructor" e "prototype" vindos de um save editado trocariam o protótipo dos objetos do jogo
    bruto = JSON.parse(texto, (k, v) => (k === "__proto__" || k === "constructor" || k === "prototype" ? undefined : v));
  } catch (e) {
    return { meta: {}, run: null, avisos: ["o texto do save está corrompido"], ilegivel: true };
  }
  if (!ehObj(bruto)) return { meta: {}, run: null, avisos: ["o save não tem o formato esperado"], ilegivel: true };
  let s = bruto,
    v = ehNumNaoNeg(s.v) ? Math.floor(s.v) : 0;
  if (v > VERSAO_SAVE) avisos.push(`save da versão ${v}, mais nova que esta (${VERSAO_SAVE}): lido no que esta versão entende`);
  for (; v < VERSAO_SAVE; v++) s = MIGRACOES[v](s);
  return { meta: sanearMeta(s.meta, cat, avisos), run: sanearRun(s.run, cat, avisos), avisos, ilegivel: false };
}

/** texto a gravar: sempre com a versão do formato */
export function textoSave(meta: Meta, run: Run | null) {
  const { moderador, ...m } = meta; // o modo moderador é da sessão: não vai para o save (nem para o Steam Cloud)
  return JSON.stringify({ v: VERSAO_SAVE, meta: m, run });
}

// ---------------------------------------------------------------- progresso permanente
function sanearMeta(m: unknown, cat: Catalogo, avisos: string[]): SaveLido["meta"] {
  if (m === undefined || m === null) return {};
  if (!ehObj(m)) {
    avisos.push("progresso com formato errado: começa do zero");
    return {};
  }
  const out: Obj = { ...m };
  const tirar = (k: string, motivo: string) => {
    delete out[k];
    avisos.push(`${k}: ${motivo}`);
  };
  for (const k of ["essencia", "recorde", "jornadas", "recordeCombo", "recordeEss"])
    if (k in out && !ehNumNaoNeg(out[k])) tirar(k, "não era um número válido");
  if ("dexMarco" in out && !ehNumNaoNeg(out.dexMarco)) tirar("dexMarco", "não era um número válido");
  // Ira dos Reinos: juramentos (id → nível) e recorde por Guardião (era → pontos). Nível ou ponto ilegível sai; era desconhecida
  // sai do recorde. Os ids de juramento são conferidos pelo jogo (08k_ira), que ignora os que não conhece
  if ("ira" in out) {
    const ira = out.ira;
    if (!ehObj(ira)) tirar("ira", "não era uma tabela (Mesa dos Juramentos vazia)");
    else {
      const tab = (v: unknown, ok: (k: string) => boolean) =>
        ehObj(v) ? Object.fromEntries(Object.entries(v).filter(([k, n]) => ok(k) && ehNumNaoNeg(n) && Number.isInteger(n))) : {};
      const sel = tab(ira.sel, k => k.length < 40),
        rec = tab(ira.rec, k => cat.eras.has(k));
      if (
        !ehObj(ira.sel) ||
        !ehObj(ira.rec) ||
        Object.keys(sel).length !== Object.keys(ira.sel).length ||
        Object.keys(rec).length !== Object.keys(ira.rec).length
      )
        avisos.push("ira: juramentos ou recordes ilegíveis removidos");
      out.ira = { ...ira, sel, rec };
    }
  }
  // listas de ids: só ficam os que o conteúdo tem (um id desconhecido quebrava o Pacto e as telas de coleção)
  const listas: [string, ReadonlySet<string>][] = [
    ["liberados", cat.linhas],
    ["lendas", cat.lendas],
    ["deuses", cat.deuses],
    ["talismas", cat.talismas]
  ];
  for (const [k, conhecidos] of listas) {
    if (!(k in out)) continue;
    const l = out[k];
    if (!Array.isArray(l)) {
      tirar(k, "não era uma lista");
      continue;
    }
    const bons = [...new Set(l.filter((id): id is string => typeof id === "string" && conhecidos.has(id)))];
    if (bons.length !== l.length) avisos.push(`${k}: ${l.length - bons.length} item(ns) desconhecido(s) ou repetido(s) removido(s)`);
    if (k === "liberados" && !bons.length) tirar(k, "nenhum monstro conhecido (volta à coleção inicial)");
    else out[k] = bons;
  }
  // tabelas de números (contadores, conquistas, loja)
  for (const k of ["cont", "conq", "loja"]) {
    if (!(k in out)) continue;
    const t = out[k];
    if (!ehObj(t)) {
      tirar(k, "não era uma tabela");
      continue;
    }
    const bons = Object.fromEntries(Object.entries(t).filter(([, n]) => ehNum(n)));
    if (Object.keys(bons).length !== Object.keys(t).length) avisos.push(`${k}: valores que não eram números removidos`);
    out[k] = bons;
  }
  // Bestiário: { id: { f: formas vistas (bits), r: raridades vistas } }
  if ("dex" in out) {
    const d = out.dex;
    if (!ehObj(d)) tirar("dex", "não era uma tabela (refeito a partir da coleção)");
    else {
      const bons: Obj = {};
      for (const [id, e] of Object.entries(d))
        if (cat.linhas.has(id) && ehObj(e) && ehNumNaoNeg(e.f))
          bons[id] = { ...e, f: Math.floor(e.f), r: Array.isArray(e.r) ? e.r.filter(x => typeof x === "string") : [] };
      if (Object.keys(bons).length !== Object.keys(d).length) avisos.push("dex: entradas desconhecidas ou ilegíveis removidas");
      out.dex = bons;
    }
  }
  if ("som" in out) {
    const som = out.som;
    if (!ehObj(som)) tirar("som", "não era uma tabela");
    else if ("vol" in som && !(ehNum(som.vol) && som.vol >= 0 && som.vol <= 1)) {
      const { vol, ...resto } = som;
      out.som = resto;
      avisos.push("som.vol: fora de 0 a 1");
    }
  }
  // missões do dia: sem a lista, o jogo sorteia as do dia de novo
  if (
    "diarias" in out &&
    !(ehObj(out.diarias) && Array.isArray(out.diarias.lista) && (out.diarias.seq == null || ehNumNaoNeg(out.diarias.seq)))
  )
    tirar("diarias", "formato errado (sorteadas de novo)");
  // Códice das reações: só nomes (texto); qualquer outra coisa sai da lista
  if ("codice" in out && !(Array.isArray(out.codice) && out.codice.every(x => typeof x === "string")))
    tirar("codice", "não era uma lista de nomes");
  // o modo moderador vale só na sessão (?moderador ou 5 toques): um save com ele ligado não libera nada
  if ("moderador" in out) delete out.moderador;
  for (const k of ["modUsado", "escolhaManual", "escolhaRapida", "dicaReacao", "efReduzidos", "vibrar", "mesaVista"])
    if (k in out && typeof out[k] !== "boolean") {
      out[k] = !!out[k];
      avisos.push(`${k}: não era sim/não`);
    }
  return out as SaveLido["meta"];
}

// ---------------------------------------------------------------- run salva
// A run é conferida no que o jogo precisa para continuar; se algo essencial estiver errado, ela é descartada inteira
// (remendar uma run pela metade daria uma partida diferente da que foi salva).
function sanearRun(r: unknown, cat: Catalogo, avisos: string[]): Run | null {
  if (r === undefined || r === null) return null;
  const erro = problemaRun(r, cat);
  if (erro) {
    avisos.push(`run salva descartada: ${erro}`);
    return null;
  }
  return r as Run;
}
function problemaRun(r: unknown, cat: Catalogo): string | null {
  if (!ehObj(r)) return "não é uma run";
  if (!Array.isArray(r.pacto) || !r.pacto.every(el => typeof el === "string" && cat.elementos.has(el)))
    return "pacto com elemento desconhecido";
  if (typeof r.universo !== "string" || !cat.universos.has(r.universo)) return "mapa desconhecido";
  for (const k of ["profundidade", "eraIdx", "mapaNaEra"]) if (!ehNumNaoNeg(r[k])) return `${k} não é um número válido`;
  if (!Array.isArray(r.selos) || !r.selos.length) return "equipe vazia";
  // raridade fora da lista deixava o dano em NaN (o chefe sumia sem morrer e a run travava)
  // ramo fora da lista do monstro dava erro em todo quadro (a partida congelava)
  const ramoOk = (m: Obj) =>
    m.ramo == null || (Number.isInteger(m.ramo) && (m.ramo as number) >= 0 && (m.ramo as number) < (cat.ramos.get(m.id as string) ?? 0));
  const monstroOk = (m: unknown) =>
    ehObj(m) && typeof m.id === "string" && cat.linhas.has(m.id) && typeof m.rar === "string" && RARIDADES_MONSTRO.has(m.rar) && ramoOk(m);
  for (const s of r.selos) {
    if (!ehObj(s) || !ehNumNaoNeg(s.nivel) || !ehObj(s.pod)) return "selo da equipe ilegível";
    if (s.mon !== null && s.mon !== undefined && !monstroOk(s.mon)) return "monstro da equipe desconhecido";
  }
  for (const k of ["reserva", "ninho", "reliquias", "elos"]) if (k in r && !Array.isArray(r[k])) return `${k} não é uma lista`;
  if (Array.isArray(r.reserva) && !r.reserva.every(monstroOk)) return "monstro da reserva desconhecido";
  if (Array.isArray(r.ninho) && !r.ninho.every(o => ehObj(o) && typeof o.id === "string" && cat.linhas.has(o.id)))
    return "ovo do ninho desconhecido";
  // relíquias e elos são nomes; a bolsa conta quantidades (número no lugar de nome quebrava o cálculo da equipe,
  // e texto entrava no HTML da tela)
  const soTexto = (l: unknown) => Array.isArray(l) && l.every(x => typeof x === "string" && x.length < 80);
  if ("reliquias" in r && !soTexto(r.reliquias)) return "relíquias ilegíveis";
  if ("elos" in r && !soTexto(r.elos)) return "elos ilegíveis";
  if ("itens" in r && !(ehObj(r.itens) && Object.values(r.itens).every(ehNumNaoNeg))) return "bolsa ilegível";
  if ("banidos" in r && !(Array.isArray(r.banidos) && r.banidos.every(x => typeof x === "string"))) return "cartas banidas ilegíveis";
  if ("banir" in r && !ehNumNaoNeg(r.banir)) return "banimentos ilegíveis";
  if ("faro" in r && !ehNumNaoNeg(r.faro)) return "Faro ilegível";
  if ("folegoCap" in r && !ehNumNaoNeg(r.folegoCap)) return "Segundo Fôlego ilegível";
  if ("regrasVistas" in r && !(Array.isArray(r.regrasVistas) && r.regrasVistas.every(x => typeof x === "string")))
    return "regras vistas ilegíveis";
  if ("ovoEpicoMapa" in r && !ehNumNaoNeg(r.ovoEpicoMapa)) return "Ovo Épico do mapa ilegível";
  if ("elementais" in r && r.elementais != null && !ehObj(r.elementais)) return "Poder do Elemento ilegível";
  // Ira da run: mexer nela pela metade mudaria a dificuldade da partida salva
  const tabNum = (v: unknown) => ehObj(v) && Object.values(v).every(ehNum);
  const niveis = (v: unknown) => ehObj(v) && Object.values(v).every(n => ehNumNaoNeg(n) && Number.isInteger(n));
  if ("ira" in r && !(ehObj(r.ira) && niveis(r.ira.sel) && ehNumNaoNeg(r.ira.pts))) return "Ira ilegível";
  if ("iraAplic" in r && !tabNum(r.iraAplic)) return "Ira ilegível";
  return null;
}
