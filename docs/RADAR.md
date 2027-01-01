# Radar (pendências combinadas com o dono)

Itens para fazer na hora certa. Cada um sai daqui quando entra na PR.

## Quando as imagens novas chegarem (computador com as artes conectado)

1. **Sereia vira Serena.** No mito original ela é do vento e voa; "sereia" faz o jogador pensar em bicho aquático.
   - Troca em tudo que o jogador lê: nome (`id: "sereia"` em `js/dados.js`/dados de origem), forma jovem "Sereia Jovem",
     evoluções "Sereia das Rochas", "Sereia Solitária", "Sereia do Mar Profundo", supremos "Coro das Sereias" e
     "Sereia Ancestral", textos de carta e o grupo de inimigos "Sereias sombrias" (decidir o nome com o dono).
   - Troca do id `sereia` → `serena` com migração no save (`00_save.ts` + caso em `testes/save.js`), arquivos
     `arte/monstros/ar/sereia__*.webp` → `serena__*.webp`, `arte/manifesto.json`, prompts (`docs/prompts/…/03 - sereia`,
     `MANIFESTO.csv`, `ferramentas/prompts_v2_base.json`, `grades_arte.js`) e a pasta das artes no computador do dono.
   - Não mexer na Iara ("sereia de rio", aquática): é outro monstro.
2. **Conferir as imagens novas** (2 categorias de monstros ainda em geração) com `npm run artes`, encaixar no jogo e
   reavaliar o estilo herói × monstros e os efeitos por código sobre a arte nova.
