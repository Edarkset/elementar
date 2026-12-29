# Placar das metas de game design: compara baterias do robô com os alvos (docs/METAS.md).
# python3 testes/metas.py aleatoria.json [sinergia.json]
# Com dois arquivos, o segundo é o robô que escolhe com critério: a diferença de chegada mostra se as escolhas importam.
import json, sys, statistics as st

ALVO_MAPAS = 9  # a Jornada: chegar ao mapa 9 conta como vitória enquanto ela não existe no jogo


def ler(arq):
    R = json.load(open(arq))
    vs = {r.get("versao") for r in R}
    if len(vs) > 1:
        sys.exit(f"{arq}: bateria mista ({len(vs)} versões do jogo compilado). Rode de novo com o código parado.")
    return R


def pct(x):
    return f"{x * 100:4.0f}%"


def linha(nome, valor, alvo, ok):
    print(f"  {'ok ' if ok else 'XX '} {nome:<44} {valor:<22} alvo {alvo}")


def placar(arq, R):
    n = len(R)
    venceu = sum(1 for r in R if r["profundidade"] >= ALVO_MAPAS) / n
    cedo = sum(1 for r in R if r["morreu"] and r["mapaMorte"] <= 2) / n
    print(f"== {arq} · {n} runs · política {R[0].get('politica', 'aleatoria')}")
    linha(f"chegaram ao mapa {ALVO_MAPAS}", pct(venceu), "25-35% (acaso) · 55-70% (critério)", True)
    linha("mortes nos mapas 1-2", pct(cedo), "≤ 8%", cedo <= 0.08)
    # ritmo das cartas: intervalo entre telas de nível
    iv = {"1-3": [], "7-9": []}
    asc79 = [0, 0]
    soAsc = [0, 0]  # telas dos mapas 7-9 em que só há Ascensão/Talismã para escolher (o conteúdo acabou)
    escolhas = []
    for r in R:
        cs = [c for c in r.get("cartas", []) if c["tela"].startswith("Nível")]
        for a, b in zip(cs, cs[1:]):
            if a["mapa"] == b["mapa"] and b["t"] > a["t"]:
                faixa = "1-3" if b["mapa"] <= 3 else "7-9" if 7 <= b["mapa"] <= 9 else None
                if faixa:
                    iv[faixa].append(b["t"] - a["t"])
        for c in cs:
            if 7 <= c["mapa"] <= 9:
                asc79[1] += 1
                asc79[0] += c["escolha"].startswith("Ascensão")
                of = [o for o in c.get("oferta", []) if o]
                if of:
                    soAsc[1] += 1
                    soAsc[0] += all(o.startswith("Ascensão") or o.startswith("Talismã") for o in of)
        escolhas.append(len(cs))
    for k, alvo in (("1-3", (18, 25)), ("7-9", (30, 45))):
        if iv[k]:
            m = st.median(iv[k])
            linha(f"segundos entre telas de nível (mapas {k})", f"{m:.1f} s", f"{alvo[0]}-{alvo[1]} s", alvo[0] <= m <= alvo[1])
    if asc79[1]:
        a = asc79[0] / asc79[1]
        linha("cartas de Ascensão nos mapas 7-9", pct(a), "≤ 20%", a <= 0.2)
    if soAsc[1]:
        a = soAsc[0] / soAsc[1]
        linha("telas só com Ascensão/Talismã (mapas 7-9)", pct(a), "≤ 10%", a <= 0.1)
    H = [h for r in R for h in (r.get("horda") or [])]
    if H:
        vz = st.mean(h["telaVazia"] for h in H)
        linha("tela quase vazia (< 6 na tela)", pct(vz), "≤ 4%", vz <= 0.04)
        # pico típico de cada run (mediana entre as runs), não o maior de todas: um único quadro raro não decide a meta
        picos = [max(h["picoTotal"] for h in (r.get("horda") or [{"picoTotal": 0}])) for r in R]
        pico = st.median(picos)
        linha("pico de inimigos (mediana · maior)", f"{pico:.0f} · {max(picos)}", "150-250", 150 <= pico <= 250)
    tt = [m["ttkChefe"] for r in R for m in r["mapas"]]
    if tt:
        md = st.median(tt)
        p90 = sorted(tt)[int(len(tt) * 0.9)]
        linha("tempo para vencer o chefe (mediana · p90)", f"{md:.0f} s · {p90:.0f} s", "40-70 s · ≤ 100 s", 40 <= md <= 70 and p90 <= 100)
    rc = sum(r.get("recContato", 0) for r in R)
    rb = sum(r.get("recBala", 0) for r in R)
    if rc + rb:
        c = rc / (rc + rb)
        linha("parte do dano recebido por contato", pct(c), "≤ 50%", c <= 0.5)
    vm = [v for r in R for i, v in enumerate(r.get("vidaMin", [])) if 6 <= i <= 8]
    if vm:
        m = st.median(vm)
        linha("vida mínima nos mapas 7-9 (mediana)", pct(m), "30-50%", 0.3 <= m <= 0.5)
    F = {}
    for r in R:
        for k, v in (r.get("porFonte") or {}).items():
            F[k] = F.get(k, 0) + v
    tot = sum(F.values()) or 1
    if F:
        rea = F.get("reacao", 0) / tot
        linha("parte do dano vinda de reações", pct(rea), "30-45%", 0.3 <= rea <= 0.45)
    ramos = {}
    for r in R:
        for c in r.get("cartas", []):
            if c["tela"].startswith("Evolução") or "ramo" in c["tela"].lower():
                ramos[c["escolha"]] = ramos.get(c["escolha"], 0) + 1
    if escolhas:
        m = st.median(escolhas)
        linha("telas de nível por run (mediana)", f"{m:.0f}", "45-60 por Jornada", 45 <= m <= 60)
    return venceu


vs = [placar(a, ler(a)) for a in sys.argv[1:]]
if len(vs) == 2:
    d = vs[1] - vs[0]
    print()
    linha("escolha que importa (critério − acaso)", f"{d * 100:+.0f} p.p.", "≥ +20 p.p.", d >= 0.2)
