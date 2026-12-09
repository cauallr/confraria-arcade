# Continuidade em outro chat

Este arquivo serve como ponto de partida para trabalhar em um próximo jogo no mesmo projeto. A solicitação do usuário para um jogo novo deve definir seu escopo; este arquivo não autoriza iniciar outra entrega.

## Estado para o próximo chat

- Jogos disponíveis na versão local: 21, Última Runa, Bingo e Poker. Os próximos dois jogos serão definidos pelo usuário no novo chat.
- Abra a mesma pasta `confrade-arcade`. Os ajustes de usabilidade e de PO posteriores ao commit `02d2ba0` estão no diretório de trabalho.
- O lobby usa **Jogo e regras** para escolher o jogo, configurar as regras e ajustar lugares e PO. Durante uma partida, o menu compartilhado **Detalhes** cuida da sala, dos espectadores e do saldo.
- O saldo de PO acompanha os jogadores entre os jogos da mesma sala. **Detalhes → Ajustar PO** permite repor saldo durante o jogo. Assim que houver saldo suficiente, a próxima rodada volta à contagem de 7 segundos. No Poker com PO, ajustes de jogadores sentados durante uma mão são aplicados ao fim dela.
- Os testes de navegador para o menu compartilhado e a reposição de saldo estão em `tests/e2e/table-usability.spec.ts` e `tests/e2e/table-funds.spec.ts`.
- O serviço no Render foi pausado a pedido do usuário. A publicação depende de autorização no novo chat.

## Antes de alterar o projeto

1. Trabalhar apenas dentro da pasta `confrade-arcade`. Ler `docs/PRD.md`, `docs/ROADMAP.md`, `docs/PROGRESS.md`, `docs/PENDING_DECISIONS.md` e as regras do jogo afetado.
2. Inspecionar contratos em `packages/shared`, motores em `packages/game-21` e `packages/game-uno`, servidor em `apps/server`, interface em `apps/web` e testes em `tests`. Respeitar os limites de privacidade, controle de personagens, turnos e sincronização via Socket.IO.
3. Implementar o novo jogo em módulo próprio e integrar catálogo, lobby, servidor e interface somente conforme a autorização atual. Verificar por testes de motor, integração com clientes independentes e E2E. Executar lint, tipos, build e smoke de produção.
4. Atualizar PRD, ROADMAP e PROGRESS com requisitos, decisões e evidências reais. Não marcar os aceites físicos/externos da E8 como concluídos sem teste correspondente.

## Publicação existente

- Repositório privado: `cauallr/confraria-arcade`, branch `main`.
- Serviço existente: <https://confraria-arcade.onrender.com/>. Render Free, Auto-Deploy desligado; a atualização exige deploy manual do commit publicado no GitHub.
- Antes de enviar, usar `npm run prepare:render`. O script copia somente arquivos permitidos para `.cache/render-upload`, exclui dados locais e gera o manifesto `.cache/qa/render-package.json`. Conferir as diferenças com o commit remoto, publicar sem sobrescrever mudanças concorrentes e verificar o SHA implantado e o estado Live.
- Não enviar `.env`, `.data`, `.cache`, `node_modules`, resultados de testes, credenciais ou informações pessoais. Não modificar firewall, túnel ou configuração do computador para publicar. Reiniciar o serviço apaga salas, contas e partidas em memória; comunicar isso ao usuário.
- O acesso a conectores GitHub/Render pode depender das permissões disponíveis no novo chat. Se não houver acesso, preparar e testar localmente e pedir somente a autorização necessária para a publicação.

## Comandos

`npm install`, `npm run dev`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`, `npm run test:e2e:production`, `npm run smoke:production`, `npm run smoke:render`.
