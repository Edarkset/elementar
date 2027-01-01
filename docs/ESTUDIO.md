# Estúdio Elementar (agentes)

Como o trabalho no jogo é dividido entre agentes, no molde de um estúdio de videogame.
As definições de cada papel ficam em `.claude/agents/`.

## Organograma

```
                         BOARD
     CEO (visão) · CTO (técnica) · CFO (custo) · CMO (mercado) · RH (coerência e pessoas)
                           │
          ┌────────────────┴────────────────┐
   Gerência Visual                        Gerência de Produto
          │                                      │
   ┌──────┼───────────┐                 ┌────────┴────────┐
 Arte/VFX  Render/Luz  Cenário vivo    UI/HUD        Game Design
 (coord.)  (coord.)    (coord.)        (coord.)      (coord.; inclui
                                                      movimento da equipe)
```

| Nível | Papel | Arquivo | Faz |
|---|---|---|---|
| Área | Arte/VFX | `area-arte-vfx.md` | Efeitos por código sobre a arte existente |
| Área | Render/Luz | `area-render-luz.md` | Luz, sombra, névoa, ruído, nitidez, normais |
| Área | UI/HUD | `area-ui-hud.md` | HUD, placar, telas, acessibilidade |
| Área | Cenário vivo | `area-render-luz.md` | Relevo do chão, sombra dos objetos, fogo/gelo/água do cenário e interações visuais |
| Área | Game Design | `area-game-design.md` | Estrutura de run, meta-progressão, equilíbrio medido, movimento da equipe |
| Juiz da área | Coordenador | `coordenador.md` | Revisa e testa o trabalho da área; nota e ajustes |
| Juiz das áreas | Gerente | `gerente.md` | Conflitos entre áreas e prioridade |
| Decisão final | Board | `board-ceo/cto/cfo/cmo/rh.md` | Voto: aprova, aprova com condições ou veta |
| Pessoas | RH (no board) | `board-rh.md` | Nota de cada agente da rodada; pede a troca de quem ficou abaixo de 6 |

## Fluxo de uma rodada

1. **Produção (eu)** escolhe os itens da rodada a partir dos relatórios e divide por área.
2. **Áreas** trabalham em paralelo, cada uma no seu ramo isolado, com testes e fotos.
3. **Coordenador** de cada área julga o ramo: aprovado, com ajustes ou reprovado.
4. **Gerentes** julgam o conjunto das suas áreas e resolvem conflitos.
5. **Board** vota. Com condição, a área corrige e volta só para quem pediu.
6. **RH** dá nota a cada agente da rodada. Quem fica abaixo de 6 (ou repete erro grave) é trocado: a Produção abre um agente novo para a área, com a orientação do RH, e o item é refeito.
7. **Produção** junta os ramos aprovados, roda `npm run testar` completo e sobe na PR (tudo se acumula na mesma PR até o dono aprovar).

## Regras de todas as áreas

- Arte e cenários não mudam; o código só aperfeiçoa.
- Simulação idêntica, salvo mudança de equilíbrio medida com o robô.
- `npx prettier --write src` (nunca no css), `tsc`, catraca sem subir, `npm run testar`.
- Tudo visual atrás de `!SIM.ativo`, respeitando `QUAL` e "Efeitos reduzidos".
