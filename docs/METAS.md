# Metas de game design (medidas pelo robô)

Placar: `python3 testes/metas.py aleatoria.json sinergia.json`.
As baterias saem de `node testes/rodar_bot.js --n 48 --mapas 9 [--politica sinergia] --saida X.json`.

São dois robôs:
- **acaso**: escolhe qualquer carta;
- **critério** (`--politica sinergia`): escolhe a carta dourada ou a de raridade mais alta.

Se o robô com critério não vencer bem mais que o do acaso, as escolhas não importam.

Cuidados com a régua:
- **Use 48 partidas ou mais por grupo.** Com 24, a diferença entre os robôs varia ±25 pontos só por sorte.
- **Não recompile durante uma bateria.** Cada partida grava a versão do jogo, e o placar recusa uma bateria mista.
- **Cada partida roda num navegador limpo.** O save de uma partida não passa para a seguinte.
- **As sementes são pareadas.** A mesma semente dá o mesmo monstro inicial e a mesma Aliança nos dois robôs. O placar mostra as vitórias discordantes e o teste de McNemar.

| Medida | Alvo |
|---|---|
| Chegar ao mapa 9 (a Jornada) | 25–35% (acaso) · 55–70% (critério) |
| Critério menos acaso | ≥ +20 pontos |
| Mortes nos mapas 1–2 | ≤ 8% |
| Segundos de mapa por tela de nível (segundos jogados ÷ telas) | 18–25 s (mapas 1–3) · 30–45 s (mapas 7–9) |
| Cartas de Ascensão nos mapas 7–9 | ≤ 20% |
| Telas só com Ascensão/Talismã (mapas 7–9) | ≤ 10% |
| Tela quase vazia (< 6 inimigos) | ≤ 4% |
| Pico de inimigos (mediana do pico de cada partida) | 150–250 |
| Tempo para vencer o chefe | mediana de 40–70 s · p90 ≤ 100 s |
| Parte do dano recebido por contato | ≤ 50% |
| Vida mínima nos mapas 7–9 | 30–50% |
| Parte do dano vinda de reações | 30–45% |
| Telas de nível por Jornada vencida | 45–60 |

Origem: validador de game design do estudo de 12/2026, que usou teoria das escolhas significativas, curva de poder contra ameaça e flow.

## Ira dos Reinos (medida de 01/2027)

Juramentos da Mesa (`src/jogo/08k_ira.ts`) medidos com `--ira '{"id":nível}'`, 48 sementes pareadas, 9 mapas.
Vitória = chegar ao fim do mapa 9. Base sem Ira: acaso 44% · critério 67% (critério − acaso +23; mortes nos mapas 1–2: 4% · 8%).
Os juramentos de inimigo entram numa rampa por mapa: ×0,25 no mapa 1, ×0,5 no 2, ×0,75 no 3, ×1 nos mapas 4–6, ×1,3 nos 7–9, ×0,5 no Abismo.

| Cenário | Ira | Acaso (Δ vitória · Δ mapas) | Critério (Δ vitória · Δ mapas) |
|---|---|---|---|
| Horda Voraz 1 (só horda +15%) | 1 | −4 · −0,52 | **+10** · +0,75 (mais abates = mais XP: virou ganho) |
| Horda Voraz 1 (horda +15%, XP −10%) | 1 | −6 · −1,00 | −2 · −0,48 |
| Couro Grosso 1 | 1 | +6 · −0,56 | +4 · +0,23 |
| Passo Rápido 1 | 1 | 0 · −0,44 | −10 · −0,52 |
| Ferida Aberta 1 | 2 | −8 · −1,15 | −2 · +0,15 |
| Escolha Estreita | 1 | 0 · 0,00 | +6 · +0,46 |
| Portais sem Cura total e Ovo Raro | — | **+17** · +0,40 (10 × 2) | −2 · −0,05 (41 sementes) |
| Portais sem Relíquia e Recrutar | — | **+8** · +0,40 | −4 · +0,31 |
| Combo A sem rampa (Horda, Couro, Passo, Ferida, Portais 1) | — | 0 · −0,77 | −21 · −1,15 |
| Combo A, rampa ×0,5 nos mapas 1–2 | — | −27 · −2,04 | −23 · −1,40 |
| Combo A, rampa final (Portais sem Relíquia/Recrutar) | 5 | −27 · −1,38 | −21 · −0,88 |
| **Combo B, rampa final** (Horda 1, Couro 1, Passo 1, Ferida 2) | 7 | −25 · −1,46 | **−31** · −1,19 (18 × 3) |

| Combo | critério − acaso | mortes nos mapas 1–2 (acaso · critério) | vida mínima nos mapas 7–9 (acaso · critério) |
|---|---|---|---|
| A sem rampa | +2 | 17% · 19% | — |
| A, rampa ×0,5 | +27 | 12% · 17% | 55% · 69% |
| A, rampa final | +29 | 4% · 6% | 50% · 67% |
| B, rampa final | +17 | 4% · 10% | 36% · 54% |

- Com 48 partidas a diferença de uma condição isolada no nível 1 fica no ruído (±7 pontos); o combo é a régua.
- Ferida Aberta vale 2 por nível: o segundo nível tirou 10 pontos do critério (combo A → B). Com isso, Ira 5 (A sem os Portais) dá −21
  e Ira 7 (B) dá −31: cerca de −4,5 por ponto no critério.
- Portais Avarentos saiu: nas duas versões o acaso venceu mais e o critério não perdeu nada.
- Próxima rodada: juramentos que mudam a forma de jogar, não só os números (ovos chocam mais devagar, reações pedem mais carga,
  elites com afixo contrário à Aliança).

## Movimento da equipe (medida de 01/2027)

`src/jogo/08m_formacao.ts` troca o leque fixo atrás do herói pelo lugar de cada papel e pelo jeito de andar de cada espécie.
As posições da equipe são da simulação (os golpes saem delas), então a partida muda. 64 sementes pareadas, 9 mapas; base = bb221bd.
Duas versões medidas, as duas já juntas do ramo da PR (cujas mudanças não mexem na simulação): **v1** = 121c262 (equipe do lado
da luta) e **v2** = 52c405c (espaçamento pelo corpo desenhado, a que fica).

| Medida | Acaso: base → v1 → v2 | Critério: base → v1 → v2 |
|---|---|---|
| Chegar ao mapa 9 | 44% → 50% → 42% | 64% → 67% → 59% |
| Vitórias discordantes com a base (só base × só nova) | 8 × 12 · 12 × 11 | 14 × 16 · 14 × 11 |
| Mapas em média | 6,72 → 6,70 → 6,56 | 6,89 → 7,31 → 7,14 |
| Mortes nos mapas 1–2 | 6% → 8% → 8% | 8% → 8% → 9% |
| Dano causado por segundo | 22.940 → 21.344 (−7%) → 22.286 (−3%) | 26.470 → 29.622 → 27.971 |
| Parte do dano vinda de reações | 35% → 31% → 35% | 35% → 39% → 40% |
| Dano recebido por contato (por segundo) | 5,3 → 4,7 → 4,6 | 3,8 → 3,3 → 3,1 |
| Parte do dano recebido por contato | 51% → 55% → 50% | 45% → 45% → 44% |
| Vida mínima nos mapas 7–9 (mediana de cada mapa, como no metas.py) | 67% → 69% → 61% | 84% → 81% → 80% |
| Vida mínima nos mapas 7–9 (média do menor valor de cada partida que chega ao 9) | 49% → 50% → 43% | 60% → 60% → 64% |
| Critério − acaso | +20 → +17 → +17 | |

- Nenhuma diferença passa do ruído de 64 sementes: as vitórias discordantes ficam quase empatadas nos dois sentidos, e isso vale
  também para os ganhos (o +3 do critério na v1, com 14 × 16, não prova nada, nem a queda da v2, com 14 × 11). A queda de dano
  por segundo no acaso da v1 (−7%) sumiu na v2 (−3%).
- A primeira versão punha o suporte e a retaguarda do lado oposto à ameaça: o totem do Xamã caía longe da horda (equipes com
  suporte perdiam 1,3 mapa no acaso) e o mago mirava outros inimigos. Por isso todos ficam do lado da luta.
- v2: o corpo do monstro é a caixa da arte do estágio (meia largura 0,45 × ALVO_ARTE, meia altura 0,5 ×) e o do herói é o
  desenho dele (17 × 26 px, cabeça 22 px acima do ponto), com distância de caixa arredondada. Vagas de luta: vanguarda 28 px,
  flanco ±1,2 rad a 33 px, suporte ±1,25 rad a 27 px, retaguarda ±2,1 rad a 34 px. Nas cenas de curva, virada e combate, os
  quadros com desenhos encavalados caíram de até 62% (entre monstros) e 82% (sobre o herói) para no máximo 1%.
- Empurrar os inimigos comuns para fora do corpo do herói (até e.r + 4,5, dentro do alcance do contato, e.r + 5) não tirou o contato:
  o dano de contato por segundo até caiu um pouco.
