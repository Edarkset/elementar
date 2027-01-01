# Estúdio Elementar (agentes)

Como o trabalho no jogo é dividido entre agentes, no molde de um estúdio de videogame.
As definições de cada papel ficam em `.claude/agents/`.

## Organograma

```
                         BOARD
          CEO (visão) · CTO (técnica) · CFO (custo) · RH (coerência)
                           │
          ┌────────────────┴────────────────┐
   Gerência Visual                   Gerência de Produto
          │                                 │
   ┌──────┴──────┐                  ┌───────┴───────┐
 Arte/VFX    Render/Luz           UI/HUD       Game Design
 (coord.)    (coord.)             (coord.)      (coord.)
```

| Nível | Papel | Arquivo | Faz |
|---|---|---|---|
| Área | Arte/VFX | `area-arte-vfx.md` | Efeitos por código sobre a arte existente |
| Área | Render/Luz | `area-render-luz.md` | Luz, sombra, névoa, ruído, nitidez, normais |
| Área | UI/HUD | `area-ui-hud.md` | HUD, placar, telas, acessibilidade |
| Área | Game Design | `area-game-design.md` | Estrutura de run, meta-progressão, equilíbrio medido |
| Juiz da área | Coordenador | `coordenador.md` | Revisa e testa o trabalho da área; nota e ajustes |
| Juiz das áreas | Gerente | `gerente.md` | Conflitos entre áreas e prioridade |
| Decisão final | Board | `board-ceo/cto/cfo/rh.md` | Voto: aprova, aprova com condições ou veta |

## Fluxo de uma rodada

1. **Produção (eu)** escolhe os itens da rodada a partir dos relatórios e divide por área.
2. **Áreas** trabalham em paralelo, cada uma no seu ramo isolado, com testes e fotos.
3. **Coordenador** de cada área julga o ramo: aprovado, com ajustes ou reprovado.
4. **Gerentes** julgam o conjunto das suas áreas e resolvem conflitos.
5. **Board** vota. Com condição, a área corrige e volta só para quem pediu.
6. **Produção** junta os ramos aprovados, roda `npm run testar` completo e sobe na PR.

## Regras de todas as áreas

- Arte e cenários não mudam; o código só aperfeiçoa.
- Simulação idêntica, salvo mudança de equilíbrio medida com o robô.
- `npx prettier --write src` (nunca no css), `tsc`, catraca sem subir, `npm run testar`.
- Tudo visual atrás de `!SIM.ativo`, respeitando `QUAL` e "Efeitos reduzidos".
