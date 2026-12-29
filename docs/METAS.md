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
