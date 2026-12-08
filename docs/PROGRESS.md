# Progresso — CONFRARIA ARCADE
## Visibilidade e resumo do 21 - 07/12/2026

Solicitados modo de duas primeiras cartas e revelação final configurável. Implementados configuração independente nunca/rodada/fim da partida, projeção parcial sem envio do total oculto, privacidade do controlador e resumo público das mãos/resultados da última rodada. Padrões escondido/sem revelação preservados. Regressão local: **473 casos aprovados** (269 unitários/integração + 102 E2E desenvolvimento + 102 E2E produção); lint, tipos, build, smoke:production e smoke:render aprovados. Após ajuste visual restrito ao resumo, mais 4 E2E em desenvolvimento e 4 em produção passaram; capturas desktop e celular revisadas.

Publicado em <https://confraria-arcade.onrender.com/> no commit [312ffd8](https://github.com/cauallr/confraria-arcade/commit/312ffd8d9f98dce67856509d0e92be0cd14f3be5); deploy manual `dep-dcbov0nlk1mc73f7k2t0` observado como Live em 08/12/2026 às 02:03 GMT-3. Três clientes Socket.IO externos confirmaram cartas parciais sem total oculto, própria mão completa, revelação somente no fim escolhido, cartas/resultados completos para todos, espectador sem controles e privacidade restaurada em nova partida escondida. Sala de QA encerrada. Plano Free e Auto-Deploy desligado preservados. P-14 e P-16 da E8 continuam pendentes. Guia de continuidade em `docs/NEXT_CHAT.md`.


## Alternância contra a banca - 07/12/2026

Usuário solicitou jogador → banca → jogador, com uma ação por vez. Implementado nos modos simples/personalizado e banca manual. Com vários jogadores, percorre os assentos antes da ação da banca. Banca compra uma carta por volta, para em 17/estouro e jogadores ativos continuam; se só a banca restar, conclui sua regra. Revelação na primeira vez da banca, renovação de prazo por nova vez e controle privado preservados. A banca automática responde como parte da ação autoritativa do jogador; a interface recebe as mudanças de cartas para animar a resposta. Banca manual apresenta sua vez e devolve o controle após comprar/parar, sem encerrar indevidamente a rodada.

Validação local final: **455 casos aprovados** (259 unitários/integração + 98 E2E em desenvolvimento + 98 E2E em produção). Lint, tipos, build e smoke:production/smoke:render aprovados. Inclui comparação das duas implementações do 21, uma carta da banca por volta, múltiplos jogadores, soft 17, estouro, controle manual, privacidade em sockets e devolução da vez pela interface.

Publicado em https://confraria-arcade.onrender.com/, commit [ef0ca39](https://github.com/cauallr/confraria-arcade/commit/ef0ca390d18f206fe25a08902b08300735c80ce1). Deploy manual dep-dcbd6i7avr4c73aqmu1g observado como "Deploy succeeded | Live" em 07/12 às 12:40 GMT-3. Verificação externa confirmou alternância durante uma mão ainda ativa nos modos simples e personalizado, no máximo uma carta da banca por volta, retorno ao jogador e privacidade do espectador. Sala de QA encerrada; evidência local ignorada em .cache/qa/bank-turn-live.log. Plano Free e Auto-Deploy desligado preservados. A revisão não encerra os aceites externos gerais da E8.

## Ajuste de compra e +4 na Runa - 07/12/2026

Solicitação posterior do usuário: após comprar, poder jogar qualquer carta válida da própria mão, sem passar automaticamente se ainda houver jogada. +4 liberado na própria vez mesmo havendo cartas da cor atual. Uma compra normal por turno; opções de compra voluntária/acúmulo, penalidades, prazo e privacidade preservados. Motor e textos atualizados.

Validação: 251 testes unitários/integração e 32 E2E dos cenários de descarte/revisão (16 desenvolvimento + 16 produção, desktop e celular): **283 casos aprovados nesta revisão**. Lint, tipos, build e smoke:render aprovados.

Publicado em https://confraria-arcade.onrender.com/, commit [b420bcd](https://github.com/cauallr/confraria-arcade/commit/b420bcd9915074fb260b47132721d99bf3b8dcf5). Deploy manual dep-dcbcr2mtlv9c73f8d9g0 observado como "Deploy succeeded | Live" em 07/12 às 12:16 GMT-3. Verificação externa com três clientes aprovou compra sem encerrar a vez e descarte de carta anterior à compra, textos atualizados e remoção do aviso antigo de +4. Também verificou 21 competitivo, cartas abertas/escondidas, controle privado, HTTPS e isolamento. Sala de QA encerrada; evidência local ignorada em .cache/qa/runa-purchase-live.log. Plano Free e Auto-Deploy desligado preservados. O aceite externo geral da E8 permanece com as pendências registradas abaixo.

## Revisão dos jogos - 07/12/2026

Pedido: 21 entre jogadores por turnos, vitória e visibilidade configuráveis; ordem visual da Runa, avisos/ênfase e coringa. Usuário aprovou as duas condições de vitória com conclusão de todos os turnos e cartas abertas também para espectadores.

Implementados: alternância competitiva no motor autoritativo; opções de vitória/visibilidade e seleção de modalidade explícita no lobby; projeção pública de cartas somente quando autorizada, sem ampliar controle. Corrigidos percurso circular e rotação de assentos por perspectiva. Runa recebe letreiro imediato, destaque ampliado da vez, coringa na cor escolhida e proteção da escolha contra troca de mão/turno/revisão. +4 explica sua restrição.

Verificação local final: **436 casos aprovados** (248 unitários/integração + 94 E2E em desenvolvimento + 94 E2E em produção), incluindo transporte real com espectador, cartas abertas/escondidas, renovação do prazo, assentos e animações com movimento normal/reduzido. Lint, tipos, build, revisão visual e smoke:production/smoke:render aprovados. Auditoria de execução em 07/12 sem vulnerabilidades.

**Revisão publicada em https://confraria-arcade.onrender.com/**. Commit de aplicação [0b1099b](https://github.com/cauallr/confraria-arcade/commit/0b1099b02a2e09f10ace78eaaa66a913e851ac84), deploy manual dep-dcbcgc0jo6nc73e5s7n0 observado como "Deploy succeeded | Live" em 07/12 às 11:53 GMT-3. Plano Free preservado; Auto-Deploy permanece desligado. Somente código, testes e documentos foram enviados ao repositório privado; nenhum dado local ou configuração de ambiente pessoal.

Verificação externa aprovada com três clientes Socket.IO: 21 competitivo sem banca, vitória somente 21, cartas abertas para espectadores, nova rodada escondida sem vazamento, controle restrito ao jogador/mestre e ação da Runa. HTTPS/CSP/HSTS, rejeição de origem externa, ausência de arquivos privados, cadastros em memória e nenhuma divulgação LAN confirmados. Verificação da interface pública confirmou seleção de modalidade e opções de vitória/visibilidade no lobby. Ambas as salas de QA foram encerradas. Evidência local ignorada: .cache/qa/dec7-live-render.log (somente resultados booleanos).

A execução remota anterior de CI (47253793138) foi observada como cancelada em 07/12. Isso não comprova aceite Windows; P-14 continua parcial e P-16 depende da partida em dois aparelhos físicos.

[CI da revisão](https://github.com/cauallr/confraria-arcade/actions/runs/47847044922) iniciada; seu resultado não foi usado para afirmar aprovação remota. Próximos passos: acompanhar esse aceite e validar a experiência numa sessão em dois aparelhos físicos. Esta revisão não declara a E8 encerrada.

## Preparação para Render - 03/12/2026

Hospedagem externa autorizada pelo usuário, com prioridade à segurança do PC. Repositório `cauallr/confraria-arcade` confirmado privado e vazio; acesso do conector liberado pelo usuário. Nenhum túnel, encaminhamento de portas, alteração de firewall ou agente local necessário.

- Implementados render.yaml (um Web Service Free), origem HTTPS exata, cookies seguros/HSTS, ausência de divulgação LAN e cadastros temporários com aviso no perfil.
- Implementados prepare:render com lista explícita de fontes e smoke:render para os dois jogos, rejeição de origem externa, arquivos privados e reinício de contas temporárias. Testes de navegador e smoke usam loopback e não o banco pessoal.
- Corrigida dependência ws 8.23.0, engine.io 6.6.13 e socket.io-adapter 2.5.9; auditoria de execução sem vulnerabilidades em 03/12. Dependabot sem merge automático; deploy automático desligado.
- Verificação local final: **400 casos aprovados** (228 unitários/integração + 86 E2E em desenvolvimento + 86 E2E em produção), lint, tipos, build e smoke:production/smoke:render aprovados. Cópia de publicação instalada por npm ci, compilada, podada para dependências de produção e validada por smoke:render, sem usar dados do PC. Auditoria de execução: zero vulnerabilidades.
- Documentação em RENDER.md, README, PRD, ROADMAP, SECURITY e ACCOUNTS.

**Publicado em https://confraria-arcade.onrender.com/**. Primeiro deploy Render concluído com sucesso em 03/12/2026, serviço srv-dc90850jo6nc73db5i7g, commit de aplicação dfd017e. Free/Node/Virginia, Node 24.23.0 no servidor e Auto-Deploy confirmado Off. GitHub/Render autorizados pelo usuário somente para esse repositório. Nenhum túnel ou alteração no PC/rede pessoal.

Verificação externa aprovada: três clientes reais Socket.IO, rodada completa de 21, ação de Última Runa, NPC controlado pelo mestre, mãos humanas privadas e espectador sem cartas. HTTPS, CSP/HSTS, origem externa recusada, arquivos privados ausentes, nenhum endereço LAN divulgado e cadastro em memória confirmados. Sala de teste encerrada. Evidência local ignorada: .cache/qa/render-live-verification.log; não contém senhas/tokens/cartas.

Publicação inicial de 196 fontes/configurações/documentos em b3ecd1d. CI encontrou dependência indevida de build anterior em teste de cabeçalhos; corrigida em dfd017e com fixture própria. CI Linux remota passou, incluindo os dois modos E2E, smoke de produção/Render, auditoria e carga de 10/50 clientes. No runner Windows, suítes paralelas ficaram lentas e atingiram o prazo; um worker foi configurado em 1c27bd5, preservando todos os cenários e asserções. [Nova execução remota](https://github.com/cauallr/confraria-arcade/actions/runs/47253793138) em andamento; aceite Windows continua aberto até observar o resultado completo. A mudança afeta somente a execução de testes, sem exigir reinício do serviço do jogo.

Verificação adicional pela interface pública: criação de sala, início/fim de 21, retorno ao lobby, mudança para Runa, inclusão de personagem, compra/descarte e alternância automática entre mestre/personagem observados. Painel privado do mestre presente; sala de QA encerrada e homepage conectada deixada disponível. Nenhuma partida de terceiros foi alterada.

Próximos passos: observar a nova CI e validar em dois aparelhos físicos pela URL pública. F-01 concluído: repositório privado e código enviados; P-14 parcial (Linux aprovado, Windows pendente); P-16 pendente. E8 não é declarada encerrada. O histórico abaixo descreve a situação anterior e não substitui esta atualização.

Atualizado em 29/11/2026 (America/Sao_Paulo).

## Estado

**E8 implementada e validada localmente; aceite externo ainda aberto.** Reformulação das partidas solicitada no anexo aplicada em 21/Última Runa: mesa de taverna, cartas/efeitos, câmera, resumo da última jogada e controles sem bloqueios cosméticos. Verificação atual: 384 casos aprovados (216 Vitest + 84 E2E desenvolvimento + 84 E2E produção), lint/tipos/builds/smoke aprovados. Regras, backend, contratos, lobby, cadastro e privacidade preservados. P-14/F-01 e P-16 permanecem pendentes; não declarar E8 encerrada. Auditoria e aceite desta revisão em OVERHAUL.md. Registros abaixo de 21/11 são históricos e sua política de espera foi substituída pelo PRD vigente.

## Trabalho realizado

- Estrutura local, npm workspaces, TypeScript estrito e Git local sem remoto.
- React/Vite, Node HTTP e Socket.IO com contratos tipados e validação runtime.
- Catálogo e lobby simples; a taverna ilustrada/prévia da E3 foi substituída por solicitação posterior do usuário. Diagnóstico/status/endereço LAN permanecem disponíveis no início.
- Sala com seleção de jogo exclusiva do anfitrião e sincronizada; componentes separados de membros, convite e UI.
- Scripts dev/build/start/lint/typecheck/test, Vitest, Playwright e CI básica.
- Documentação do produto, oito entregas, arquitetura e execução.

## Status das tarefas da E1

| IDs | Estado e evidência |
| --- | --- |
| F-01 | Parcial: monorepo e Git local inicializados em main; remoto GitHub privado não criado, aguardando autorização específica. Sem commits/push. |
| F-02 | Concluída: três workspaces privados, TypeScript estrito, package-lock e instalação limpa por npm ci. |
| F-03–F-06 | Concluídas: React/Vite, Node HTTP e Socket.IO reais, contratos Zod e homepage provisória com status e botão de diagnóstico. |
| F-07 | Configuração concluída e acesso pelo celular confirmado pelo usuário em 192.168.1.3:5173. Os outros adaptadores não foram validados para o celular. |
| F-08 | Concluída: dev, build, start, test, lint, typecheck, E2E e check executados. |
| F-09 | Concluída a configuração: Vitest/Playwright executados localmente; workflow Actions pronto. CI remota não executada, pois não há remoto autorizado. |
| F-10 | Concluída: README com instalação, desenvolvimento, build, testes, variáveis, LAN e diagnóstico; PRD/ROADMAP/ARCHITECTURE/PROGRESS atualizados. |

## Histórico de verificações da E1 em 20/11/2026

Ambiente real: Windows, Node 24.16.0, npm 11.13.0. Chromium Playwright instalado em `.cache/ms-playwright` pelo script do projeto.

| Verificação | Resultado |
| --- | --- |
| npm install / npm ci | Instalação inicial e reinstalação limpa aprovadas; lockfile reproduzível. |
| npm run check | Código de saída 0 na versão final, após npm ci. |
| npm run lint | Aprovado, zero avisos. |
| npm run typecheck | Shared, backend, frontend, configurações e testes aprovados em modo estrito. |
| npm test | 19 testes aprovados: 14 unitários e 5 de integração, em 2 arquivos. |
| npm run build | Shared, servidor e React compilados com sucesso. |
| npm run test:e2e | 6 testes aprovados em desktop e celular em paisagem. |
| npm run test:e2e:production | 6 testes aprovados usando o servidor e frontend compilados. |
| npm audit --omit=dev --audit-level=high | Zero vulnerabilidades reportadas nas dependências de execução. |
| npm run dev | Comando real iniciado; frontend e backend operacionais; encerrado ao fim da verificação. |
| npm start | Comando real iniciado após build; HTTP 200 em /api/health, arquivos React e Socket.IO funcionando; encerrado ao fim. |
| IPv4 do próprio computador, desenvolvimento | http://192.168.1.3:5173: Conectado, resposta de 56 ms. |
| IPv4 do próprio computador, produção | http://192.168.1.3:3001: Conectado, resposta de 54 ms. |
| Inspeção visual | Capturas desktop e paisagem revisadas; sem overflow horizontal nos tamanhos verificados. |
| ROADMAP | 106 tarefas das oito entregas comparadas com o backlog oficial; textos e IDs preservados. |

Tempos de resposta são observações pontuais no mesmo computador, não garantia de latência da rede nem teste de carga. Os testes E2E cobrem página/status/ping, dois contextos independentes e queda/retorno do transporte, em dois tamanhos de tela e em dev/produção. A reconexão testada é de Socket.IO, sem implementar a recuperação de sessões/jogadores prevista na E7.

Problemas encontrados e corrigidos: conflito de tipos entre duas versões Vite (unificado em Vite 8); callback HTTP com retorno incompatível; tipos estritos de configuração/testes; falha de tsx ao consultar usuário no Windows (substituído pelo suporte TypeScript nativo do Node 24); encerramento de árvore de processos do Playwright no Windows (setup E2E com ciclo de vida direto das fábricas); proteção contra URL HTTP malformada, com teste de sobrevivência do servidor. A suíte completa final passou após essas correções.

Capturas e rascunhos de QA ficam ignorados em `.cache/qa`; relatórios de navegador em `playwright-report` e `test-results`. Nenhum resultado local comprova execução da CI no GitHub.

## Pendências de aceite

- E1: acesso LAN no celular confirmado pelo usuário. Detalhes do aparelho e ping não informados, sem inventar medições.
- F-01: estrutura e Git locais prontos; GitHub privado não criado, aguardando autorização para ação remota. Nenhum commit ou push realizado.

## Próximos passos

Concluir a suíte final da E8 e registrar seu aceite. Regras em PRD.md, DISCARD_RULES.md e BLACKJACK_RULES.md. Solicitações da E8 autorizadas; os dez anúncios não autorizam implementar seus jogos. GitHub privado depende de autorização separada. Antes de nova entrega, reler PRD, ROADMAP e este arquivo.

A proposta de alternar a compra da banca em soft 17 não foi aprovada: o usuário pediu explicação. Mantida a regra anterior de parar em todo 17, com termos simples na interface.

## Registro de validação física informado pelo usuário

- Data: relato recebido nesta conversa em 20/11/2026; hora não informada.
- Segundo dispositivo: celular do usuário; modelo/navegador não informados.
- URL LAN utilizada: http://192.168.1.3:5173.
- Resultado: usuário relatou que funcionou; somente esse endereço funcionou no celular.
- Status/ping específicos: não detalhados pelo usuário; não registrar valores presumidos.
- Continuidade: usuário solicitou continuar as entregas; iniciada E2, preservando a execução por etapa.

## Entrega 2 — concluída e verificada em 20/11/2026

S-01–S-12 concluídas: modelo/repositório de salas, identidade opaca no navegador, apelido, criação/entrada, limite 20, presença, papéis, aprovação/rejeição, saída/encerramento, validação/autorização e testes.

| Verificação final | Evidência |
| --- | --- |
| npm run check | Código de saída 0: lint, typecheck, testes, build e ambas as suítes E2E. |
| npm test | 36 aprovados em 4 arquivos: 24 unitários e 12 de integração. |
| npm run test:e2e | 12 aprovados, cobrindo fundação e salas em desktop/celular paisagem. |
| npm run test:e2e:production | Os mesmos 12 aprovados com servidor/frontend compilados. |
| Total | 60 casos aprovados entre Vitest e os dois modos E2E. |
| QA pelo IPv4 local real | Dois contextos independentes acessaram 192.168.1.3:5173; convite gerado pela interface funcionou; convidado entrou como espectador e foi aprovado; 2/20 pessoas sincronizadas. |
| QA visual | Capturas de host desktop 1440×1000 e convidado paisagem 915×412 revisadas; sem overflow horizontal. Capturas ignoradas em .cache/qa. |

O primeiro E2E encontrou as portas de desenvolvimento ocupadas pelo servidor do usuário. A suíte foi isolada em 4173/4101/4102 sem encerrar ou reutilizar esse servidor. A QA separada usou somente uma sala criada para teste no servidor ativo e encerrou essa sala ao terminar. Não foi executado novo teste físico no celular pelo agente; os dois contextos de QA rodam no próprio computador.

### Critérios de aceitação E2

- Anfitrião cria sala e obtém código/link: comprovado por E2E e QA do link real da interface.
- Convidado entra e aparece imediatamente como espectador: comprovado em dois contextos e integração.
- Anfitrião decide solicitações: aprovação/rejeição sincronizadas; tentativa por convidado rejeitada no servidor.
- Limite de 20: integração com anfitrião e 21 entradas concorrentes; 19 convidados admitidos e 2 rejeitados, sem exceder 20.
- Membros aparecem sem recarregar: E2E verifica contador e papéis nos dois clientes após os comandos.
- Múltiplos sockets: integração verifica isolamento de salas, permissões, saída/encerramento, presença e identidade.

Também verificados: tokens não aparecem em snapshots, projeção pública não inclui campos internos, payload com ator/papel forjado é rejeitado, colisão de código não sobrescreve sala, comandos repetidos são idempotentes e IDs conflitantes são rejeitados. Reinício continua apagando salas e sessões por decisão do produto.

Limites de fase: a retomada implementada é do lobby, com convidado voltando a espectador/pedido pendente. Não há recuperação de cartas/partida, cronômetros de ausência, sucessão de anfitrião, expulsão, NPCs ou jogos. Membros desconectados mantêm a vaga; nenhum TTL ou política PD-07 foi definido implicitamente. GitHub privado e CI remota continuam pendentes de autorização/configuração, sem bloquear o funcionamento local.

## Entrega 3 — concluída e verificada em 20/11/2026

L-01–L-12 concluídas. Catálogo com as duas mesas aprovadas e CTAs de criação/entrada; cena da taverna em SVG próprio com cinco hotspots; nomes/papéis e painel do anfitrião; seleção de jogo sincronizada e autorizada no servidor; capacidade/espectadores; prévia da mesa; paisagem/rotação; transições e controles mouse/toque/teclado.

| Verificação | Resultado final |
| --- | --- |
| npm run check | Código de saída 0, incluindo lint, tipos, testes, build e E2E dev/produção. |
| npm test | 38 aprovados: 24 unitários e 14 de integração, em 4 arquivos. |
| npm run test:e2e | 18 aprovados em desktop e celular paisagem. |
| npm run test:e2e:production | 18 aprovados com frontend e servidor compilados. |
| Total | 74 casos aprovados entre Vitest e os dois modos E2E. |
| Integração de seleção | Só host seleciona; convidado e jogo desconhecido rejeitados; troca preserva código/IDs/membros; repetição não reaplica; sala paralela não recebe seleção; reconexão recebe escolha atual. |
| Navegação | Catálogo → entrada → taverna → prévia → taverna; teclado/Enter, toque real em contexto hasTouch e mouse. |
| Acessibilidade | Escape, retorno de foco dos diálogos, foco visível e alvo de toque mínimo 44 px; nenhum botão inicia partida inexistente. |
| Rotação | Em 390×844, aviso visível e cena escondida; ao mudar para 844×390, cena retorna e código é preservado, sem overflow horizontal. |
| QA visual/LAN local | Desktop 1440×1000 e paisagem 915×412 no IPv4 192.168.1.3:5173; seleção 21 vista por dois contextos; capturas de catálogo, cena e prévia revisadas; sem overflow horizontal. |

A primeira execução E2E identificou perda de foco ao desmontar o diálogo. O Modal passou a restaurar explicitamente o foco no acionador, inclusive em StrictMode. Os dois testes de teclado direcionados passaram após a correção e a suíte completa final foi repetida com sucesso.

### Critérios de aceitação E3

- Catálogo leva à sala ilustrada: fluxo automatizado de teclado e QA real do link/interface.
- Todos veem a mesma seleção do anfitrião: testes com dois clientes, isolamento de sala e QA no endereço LAN local.
- Cena não exige mundo 2D livre/3D: imagem vetorial fixa + botões HTML acessíveis sobre mesas/objetos; nenhum mecanismo de movimentação.
- Desktop/celular horizontal utilizáveis: mouse/toque, diálogos, seleção, prévia e retorno verificados em ambos os tamanhos, com aviso em retrato estreito.

### Recorte preservado

O protótipo de PD-04 usa mesas 21/descarte, quadro/balcão para participantes e porta para convite. Inspeção é local; seleção é coletiva e explícita. A prévia não é uma partida: não há baralho, distribuição, ação de jogo, temporizador, Game Core ou jogador ativo. Dez vagas por mesa representam capacidade futura; aprovação no lobby não ocupa automaticamente assentos. Regras PD-01/02/03/05/06/07 continuam abertas para as fases pertinentes. Não há áudio, expulsão ou NPCs antecipados.

A QA do agente usou dois contextos no mesmo computador; não foi feito novo teste físico no celular para E3. A sala de QA foi encerrada ao final, sem encerrar o servidor do usuário. Capturas e rascunhos ficam ignorados em .cache/qa. Não houve nova dependência, publicação, commit, push, firewall ou arquivo externo alterado. E4 não foi iniciada.

## Entrega 4 — concluída e verificada

Autorização: o usuário pediu corrigir clareza/início, tornar a partida imersiva em tela inteira, colocar detalhes em lateral retrátil, música MP3 e iniciar E4. A especificação foi consultada antes de implementar. O usuário aprovou explicitamente o conjunto básico: dealer para em todo 17, empate, prioridade de blackjack natural, sem pontos/fichas, desistência na saída/queda e retorno somente na próxima rodada após aprovação. Regras registradas em BLACKJACK_RULES.md e PRD.

Implementados B-01–B-12: Game Core, motor puro, embaralhamento servidor, projeções de privacidade, distribuição, pontuação, ações, dealer/resultados, sincronização, UI, nova rodada e testes. Música antecipada por autorização expressa, sem implementar a E8 inteira.

Verificação anterior à revisão final: npm run check aprovado, 57 testes Vitest e 22 E2E em cada modo dev/produção. QA adicional no endereço LAN 192.168.1.3:5173 terminou rodada com dois contextos independentes; tela cheia nativa funcionou no Chromium; mesa preencheu viewport desktop 1440×900 e paisagem 915×412, sem overflow horizontal. Sidebar aberta/recolhida e capturas foram revisadas. MP3 reproduziu com duração reportada de 48,065 s. QA não equivale a novo teste em dois aparelhos físicos. A sala de QA foi encerrada sem encerrar o servidor do usuário.

Refinamentos finais: uso explícito do contrato de engine na sala, alvos de toque de 44 px, textos específicos para blackjack/estouro/parada, indicador de pedidos pendentes em Detalhes e restauração do estado de fullscreen entre rodadas. Suíte completa final aprovada com código de saída 0. Depois de ajustar apenas textos de disponibilidade do 21, lint/build web e quatro regressões de catálogo/seleção também foram executados e aprovados.



### Resultados finais E4

| Verificação | Resultado |
| --- | --- |
| npm run check | Saída 0; evidência local ignorada em .cache/qa/e4-check-final.log |
| Lint / Typecheck / Build | Aprovados para os cinco workspaces, frontend/backend/configurações/testes |
| Vitest | 57 aprovados em 6 arquivos: 39 unitários e 18 de integração |
| E2E desenvolvimento | 22 aprovados: desktop e celular em paisagem |
| E2E produção | 22 aprovados com assets/servidor compilados |
| Suíte completa | 101 casos aprovados, incluindo regressões E1–E3 |
| Regressão após revisão de textos | Lint, build web e 4 testes E2E de catálogo/hotspots aprovados |
| MP3 | Reprodução real, duração, volume, pausa, MP3 pessoal via blob e restauração da trilha incluída testados nos dois perfis e nos dois modos |
| QA visual/rede | Dois clientes completaram uma rodada pelo IPv4 local; mesa ocupou 1440×900 e 915×412 sem exibir o site, lateral abriu/recolheu, fullscreen nativo funcionou no Chromium testado |

### Aceite das tarefas B-01–B-12

- B-01: contrato genérico e implementação Blackjack usados pelo RoomService; transporte/sala reutilizados.
- B-02: baralho de 52 cartas, Fisher–Yates com crypto.randomInt no servidor; fixtures determinísticas apenas por injeção interna de teste.
- B-03: visão pública sem mãos de humanos/deck e evento individual autorizado com mão própria; host e espectador não recebem cartas alheias, mesmo após resultado.
- B-04–B-08: distribuição, ases 1/11, pedir/parar, dealer S17, natural/estouro/empate e resultado testados deterministicamente.
- B-09: turno/revisão/ID/identidade validados; comandos repetidos deduplicados; ator forjado, espectador, ação fora da vez e estado velho rejeitados.
- B-10: mesa imersiva em viewport inteiro, controles de ação visíveis, lateral retrátil, fullscreen opcional com fallback e orientação paisagem.
- B-11: host escolhe roster, inicia nova rodada após resultado ou retorna à taverna mantendo código/membros. Reinício/troca silenciosos em rodada ativa são bloqueados.
- B-12: dois jogadores reais de navegador e um espectador completam rodada, com totais privados distintos e resultados consistentes; integração cobre saída/queda/retorno, late approval e roster.

A configuração de roster não é fila automática. Aprovação durante rodada só torna o membro elegível à próxima seleção do host. Saída/queda resulta em desistência segundo aprovação explícita do usuário. Troca de aba ativa preserva vínculo; sucessão, cronômetros e retomada completa continuam em E7.

### Ajustes pedidos além do backlog E4

Mesa substitui todo o site, lateral fechada por padrão e nenhum diagnóstico/catálogo/rodapé de página montado durante a partida. Preparar 21 e Iniciar partida são ações explícitas; mensagens distinguem sua vez, espera, blackjack, parada, estouro e resultado. Marcações de preparação foram removidas do 21; Descarte permanece indisponível para partidas.

Música foi antecipada por pedido expresso (parte do trabalho inicialmente previsto em P-04), sem iniciar a entrega E8. Trilha original de 48 s gerada por scripts/generate-music.mjs, mais MP3 local opcional, volume e pausa. Encoder é dependência dev-only; nenhum áudio pessoal é enviado ao servidor. Não há efeitos sonoros, NPCs, moedas, modos avançados ou implementação do Descarte.

Limitações: a nova QA do agente não usou dois dispositivos físicos; fullscreen nativo depende do navegador/ativação e tem fallback; host ausente não é sucedido automaticamente; reiniciar servidor continua apagando salas/partidas. GitHub privado/CI remota dependem de autorização/configuração. E5 não foi iniciada.

## Revisão após E4 — lobby simples, mesa 2.5D e movimento

Solicitação posterior do usuário prevalece sobre a navegação ilustrada anterior: mesa medieval com acabamento moderno/chamativo, jogadores nas bordas, animações e lobby centrado em pessoas/início. Referências oficiais de Board Game Arena, Poker Now e PlayingCards.io consultadas; decisões registradas em DESIGN.md. Nenhuma regra externa dessas plataformas foi incorporada.

Concluído:

- SimpleLobby substitui cena, hotspots e prévia. Tela principal mostra membros, pedidos, seleção de jogadores e Iniciar partida direto; aba secundária Jogo e regras.
- 21 vem selecionado; Descarte aparece Em breve, sem seleção por UI nem por comando bruto. Somente o 21 é jogável no recorte atual.
- Anfitrião configura 1–10 vagas; valor sincronizado, validado no servidor e aplicado ao roster. Convidado consulta as regras sem alterá-las. Não há fila automática.
- Preparar 21 e confirmação de nova rodada removidos. Encerrar sala mantém confirmação por afetar todos os membros.
- Mesa 2.5D por perspectiva CSS, aro com espessura, feltro, sombras e luz; assentos locais nas bordas e jogador local no rodapé. Turnos autoritativos e privacidade preservados.
- Distribuição e virada das cartas, realce de vez, entrada/resultado e efeitos decorativos; preferência de movimento reduzido respeitada.
- Diagnóstico, catálogo e rodapé institucional não aparecem no lobby nem durante a partida; música e lateral retrátil preservadas.
- README, PRD, ROADMAP, ARCHITECTURE, DESIGN e este progresso atualizados. Componentes antigos de cena/prévia/preparação removidos quando sem uso.

O usuário não aprovou alternar a compra da banca em soft 17: respondeu não conhecer os termos. Explicação fornecida e regra anterior mantida, sem nova modalidade: banca automática compra até 16 e para em todo 17, inclusive Ás+6. Não foram implementados dobrar/dividir, apostas, moedas, avatares personalizados, NPCs ou Descarte.

### Verificação da revisão

| Verificação | Resultado |
| --- | --- |
| npm run check | Saída 0; .cache/qa/redesign-final.log |
| Lint / Typecheck / Build | Aprovados |
| Vitest | 72 aprovados em 7 arquivos: 53 unitários, 19 integração |
| E2E desenvolvimento | 24 aprovados em desktop e celular paisagem |
| E2E produção | 24 aprovados com frontend/backend compilados |
| Suíte completa | 120 casos aprovados |
| Refinamento final de largura / teclado | Lint, typecheck, build web e 4 E2E por modo novamente aprovados; .cache/qa/redesign-regression.log |
| Mesa com dez | Nove assentos de adversários nas bordas, sem sobreposição de etiquetas e dentro do viewport; lugar local na base, perspectiva e animação verificadas |
| QA visual LAN local | Capturas de 1440×900 e 915×412 revisadas com dez participantes; sem overflow horizontal. Sala própria de QA encerrada; servidor do usuário preservado |

O teste de dez participantes encontrou sobreposição entre etiquetas em paisagem curta. A distribuição vertical foi ampliada e a apresentação densa compactada; regressões passaram após correção. QA também identificou nomes truncados desnecessariamente à direita; largura dos assentos corrigida e verificada novamente. As abas aceitam setas de teclado e mantêm foco/seleção coerentes.

Capturas ficam ignoradas em .cache/qa. Testes do agente usam navegadores/sockets no mesmo computador e não representam novo teste físico no celular. E4 revisada disponível para validação do usuário; **E5 não iniciada**. Próximo passo: receber feedback desta experiência; nenhuma entrega seguinte será iniciada automaticamente.

## Entrega 5 — 21 completo, implementada e verificada em 21/11/2026

Autorização recebida em 20/11/2026: começar E5. PRD, ROADMAP, PROGRESS e trechos da especificação original consultados. Proposta das pendências PD-02/03/05/10 apresentada antes de ativar regras novas; usuário aprovou competitivo/pontuação e controle/temporizador/encerramento. Pediu personalização ampla no lobby e corrigiu moedas: informar gold que cada personagem de RPG já possui, mantendo jogar sem apostar. Informou não conhecer muito Blackjack, por isso presets e explicações evitam jargão obrigatório.

### Entregue

| IDs | Implementação e aceite |
| --- | --- |
| BA-01 | Competitivo 2–10, sem banca, melhor mão válida e natural prioritário; empate compartilhado. Testes determinísticos, sockets e dois navegadores completam partida. |
| BA-02 | Dobrar/dividir opcionais, custo/ação válidos, duas mãos, ordem esquerda/direita, ases e ausência de novo split; UI e gold verificados. |
| BA-03 | Vitória/blackjack/empate com valores personalizáveis; placar por partida e campeões compartilhados. |
| BA-04 | Gold inicial individual sem distribuição automática; limite de entrada/saldo, pagamentos 1:1 e 3:2, devolução, cancelamento e deduplicação. Livre/Pontos não apostam gold. |
| BA-05/06/07 | Limite de rodadas, eliminação por vidas/gold, mínimo insuficiente e encerramento manual com reembolso da rodada incompleta. |
| BA-08 | Banca manual revela/compra/finaliza apenas na vez e segundo parar em 17; host não vê segredos humanos. |
| BA-09/10 | Múltiplos NPCs manuais no lobby; host alterna mão própria/NPCs no seletor; controle por sessão e projeção individual. Sem IA. |
| BA-11 | NPCs ocupam vagas reais, junto aos humanos; limite aplicado pelo servidor e esquema de início. Teste de limite menor comprova soma de humano+NPC, sem exceção para personagens. |
| BA-12 | Presets Livre/Pontos/Gold/Competitivo e avançado para modalidade, ações, pontuação, tempo, vidas, rodadas, banca e valor em gold. |
| BA-13 | Prazo autoritativo, hit não renova, expiração/pulo param a mão; banca segue regra. Corridas e timers obsoletos testados. |
| BA-14 | Matriz de modalidades/configurações, unidades, integração real e E2E em desenvolvimento/produção. |

### Verificação final

| Verificação | Resultado |
| --- | --- |
| npm run check | Saída 0; evidência .cache/qa/e5-check-final.log |
| Lint / Typecheck / Build | Aprovados, sem dependência nova |
| Vitest | 121 aprovados em 10 arquivos: 97 unitários e 24 de integração |
| E2E desenvolvimento | 30 aprovados em desktop e celular em paisagem |
| E2E produção | 30 aprovados usando frontend e backend compilados |
| Total | 181 casos aprovados, incluindo regressões E1–E4 |
| Prazo real | Servidor encerrou mão após 15 segundos sem comando do cliente; testes adicionais de relógio/race são determinísticos |
| QA no IPv4 local | Partida competitiva encerrada com host e dois NPCs, gold inicial diferente (777/123/60); 1440×900 e 915×412, sem overflow horizontal |
| QA visual | Lobby, configurações, mesa, duas mãos e lateral/placar revisados; geometria E2E impede aviso sobre mãos divididas |

Correções encontradas pela verificação: separação entre eventos públicos/privados exigiu aguardar o snapshot de cada cliente no teste; mão fechada não oferece botão de parar e a asserção foi ajustada à UI esperada; aviso central sobrepunha rótulos das duas mãos, corrigido com geometria verificada; abrir lateral rapidamente durante nova rodada perdia o estado porque a mesa remontava, corrigido preservando o componente por sala e repetindo apenas as animações por rodada. Suíte completa repetida após a correção da remontagem, com todos os testes verdes.

A primeira QA no servidor de desenvolvimento coincidiu com recompilações do shared/watch e foi repetida após concluir o build; a nova sala de QA terminou corretamente. Sala de QA encerrada ao final, sem matar o servidor do usuário. Navegadores/sockets rodam no mesmo computador; não foi feito novo teste físico no celular nem teste de carga. Capturas em .cache/qa e test-results são ignoradas.

README documenta instalação, execução, teste e uso dos presets, gold, NPCs, banca, ações e encerramentos. Regras aprovadas em BLACKJACK_RULES; arquitetura, PRD e ROADMAP atualizados. Não houve alteração fora de confrade-arcade, novo serviço/banco, commit, push, publicação ou mudança de firewall.

Pendências externas à E5: validação de experiência pelo usuário, GitHub privado/CI remota por autorização e recursos das fases seguintes. Descarte permanece indisponível (E6 não iniciada); sucessão/ausência/expulsão/preferências persistidas são E7. Reiniciar o servidor continua apagando salas/partidas/gold em memória. **Não avançar para E6 automaticamente.**

## Entrega 6 e revisão de entrada — concluídas tecnicamente em 21/11/2026

Autorização: usuário pediu retirar apelido da página inicial, escolher jogo antes do pop-up de criação, pedir apelido em pop-up no convite, novos anúncios Em breve e ir à próxima etapa (E6). PRD/ROADMAP/PROGRESS e a especificação original foram consultados. Antes de ativar regras novas, usuário aprovou descarte/efeitos/empilhamento/anúncio e campeonato/controle/saída/prazo. Aprovou um único card Última Runa, inspirado em UNO, disponível ao concluir E6. Aposta de cavalo, Ludo, Poker, Bingo e Quebra-cabeça continuam somente anúncios desabilitados.

### Entrada entregue

- Página inicial sem campo de apelido. Escolher 21/Última Runa abre pop-up com apelido e Criar sala; o servidor cria já com gameId escolhido, sem duas solicitações nem confirmação extra.
- Convite abre pop-up de apelido/código/Entrar; nome salvo não entra automaticamente. Entrada manual por código também usa pop-up.
- Foco explícito no apelido, Escape/restauro do acionador, estado de espera e erro no pop-up. Fechamento bloqueado apenas enquanto confirmação está em andamento.
- Paisagem curta usa campos lado a lado para manter Entrar integralmente visível; teste de viewport cobre o botão, além de criação, convite e cinco anúncios.

### Aceite U-01–U-15

| IDs | Implementação e evidência |
| --- | --- |
| U-01/02 | 108 cartas de quatro cores, números/efeitos e IDs únicos; sete por participante; visão individual por controlador. |
| U-03/04 | Cor/número/símbolo, +4 condicionado sem carta da cor, compra voluntária configurável, jogar somente a comprada ou passar e reciclagem sem repetir topo. |
| U-05/06/07 | Retorno, Salto, +2/+4/coringa e escolha de cor determinísticos; últimos efeitos aplicados antes dos pontos. |
| U-08 | Acúmulo desligado, mesmo tipo ou misto; dívida integral e restrição de +4 preservada. |
| U-09 | Anúncio com duas cartas antes da penúltima, penalidade automática 0–4, exigência configurável; UI e servidor. |
| U-10 | Retorno e Salto devolvem a vez com dois participantes; número de turno avança e renova prazo corretamente. |
| U-11/12 | Vitória ao esvaziar mão; campeonato por rodadas/meta, pontos das mãos restantes e primeiro alternando. Demonstrações em sockets e navegadores. |
| U-13 | Presets e opções no lobby, validação strict e configuração congelada; convidado consulta sem editar. |
| U-14 | Mesmos NPCs manuais e vagas do 21, alternância de mão/controlador, compra/passe forçado, prazo, encerramento manual e saída/retorno sem recuperar cartas. |
| U-15 | Unidade, relógio determinístico, sockets reais, E2E desktop/paisagem, privacidade após resultado, payload/turno/revisão/ator forjados e repetição rejeitados. |

Partidas determinísticas com todos os tamanhos 2–10, incluindo NPCs, terminam e conservam exatamente 108 IDs. Hosts só recebem mãos próprias/NPCs; adversários e espectadores nunca recebem outras cartas, mesmo após resultado. Sala/sessão/transport/timers existentes foram reutilizados; game-uno implementa GameModule. Nenhum núcleo de salas ou sockets foi copiado.

### Resultados finais

| Verificação | Resultado |
| --- | --- |
| Instalação do workspace | npm install --ignore-scripts --offline aprovado; uma dependência local, sem biblioteca externa nova; lockfile atualizado |
| npm run check | Saída 0, versão final: .cache/qa/e6-check-final.log |
| Lint / Typecheck / Build | Aprovados nos seis workspaces e nas configurações/testes |
| Vitest | 156 aprovados em 13 arquivos: 128 unitários e 28 de integração |
| E2E desenvolvimento | 40 aprovados em desktop e celular em paisagem |
| E2E produção | 40 aprovados com servidor e frontend compilados |
| Total da suíte | 236 casos aprovados, incluindo regressões completas do 21/áudio/salas |
| Regressões dirigidas de pop-up | 4 por modo aprovadas após compactar paisagem, incluindo botão integralmente no viewport; depois incluídas no check final |
| QA por IPv4 local | 192.168.1.3:5173, dois contextos 1440×900 e 915×412; criar por pop-up, convite antes de entrar, aprovação, mesa, intervenção e encerramento sincronizados |
| Visual/API na QA local | Catálogo, criação, convite, configurações e mesa revisados; zero pageerrors, sem overflow horizontal; fullscreen nativo observado ativo no Chromium |

Correções encontradas: o autofocus do React antes de abrir dialog não garantia foco, substituído por foco após showModal; localizadores de teste de Entrar passaram a distinguir o botão de fechar; dois grupos visuais do 21 tinham chave de rodada duplicada, agora usam prefixos distintos; popup de convite em paisagem podia deixar botão fora de vista, corrigido e coberto; troca de jogo após um 21 concluído conserva gold final também pela API, sem depender apenas do retorno ao lobby. A suíte completa foi repetida após as correções finais.

A QA local observou o preenchimento sem ingresso automático e executou uma rodada com baralho real até intervenção/cancelamento; término por esvaziamento e campeonato completo foram demonstrados nos testes de navegador com baralho determinístico. Capturas em .cache/qa/e6-* e test-results são ignoradas. Cada sala própria de QA foi encerrada, sem matar o servidor do usuário. Não equivale a novo teste em dois aparelhos físicos nem a teste de carga.

README registra instalação/execução/testes e uso do novo fluxo/Última Runa. PRD, ROADMAP, ARCHITECTURE, DESIGN e DISCARD_RULES consolidados. Todos os arquivos alterados ficam em confrade-arcade. Sem commit, push, publicação, firewall, banco, IA de NPC ou implementação dos cinco anúncios.

Próximo passo: validação do usuário da Entrega 6 e autorização explícita para E7. Ausência/sucessão/expulsão/preferências persistidas permanecem futuras. Reiniciar servidor apaga salas e partidas. **E7 não iniciada.**

## Entrega 7 — concluída e verificada em 21/11/2026

Autorização: usuário pediu a próxima entrega, remoção de música, revisão da lateral, distribuição e cartas da Runa indo dos assentos ao centro, e depois efeitos sonoros para ações. Aprovou explicitamente políticas de sucessão, transferência dos NPCs e desativação/expulsão. PRD, ROADMAP e este progresso foram consultados antes da implementação. E8 inteira não foi autorizada.

Implementado:

- Presença imediata, ausência em 30 s e sucessão em 60 s; coanfitrião conectado/aprovado prioritário, depois membro elegível mais antigo. Sem candidato, sala aguarda retorno. Coanfitrião não administra antecipadamente.
- Identidade única por navegador, takeover conectado sem desistência, nova aprovação depois de queda real e proibição de recuperar mãos desistidas. Entrada somente em próxima mão/partida compatível.
- Transferência manual/automática dos NPCs e suas mãos; antigo host perde acesso. game:state vincula dados privados também à revisão de sala, limpando imediatamente projeções incompatíveis.
- Desativar/desistir, expulsar com bloqueio da sessão, liberação pelo host e pedido novo. Expulsos saem do canal antes de novos broadcasts; lista de bloqueados é privada do host.
- Troca ativa confirmada e atômica entre 21/Runa: cancela/reembolsa rodada incompleta, conserva saldos liquidados, sala, código, membros, personagens e preferências de jogo.
- Preferências Zod versionadas no navegador; configurações aceitas do criador são copiadas atomicamente em nova sala. Sem copiar gold, NPCs ou partidas para armazenamento local.
- Música/MP3/gerador/encoder removidos. Efeitos originais Web Audio de distribuição, compra, jogar, passar/parar, dobrar/dividir, inversão/salto, penalidade, anúncio, desistência, turno, cancelamento e resultados. Mute/volume persistidos; primeiro gesto libera o contexto. Sem reprodução de histórico após reconexão ou em aba oculta.
- Lateral compartilhada TableDetails, controles prioritários, placar compacto, pessoas/administração agrupadas, regras/som recolhíveis. Área de jogo continua em viewport completo.
- Runa distribui sete cartas do monte aos assentos; cartas jogadas saem da pessoa para uma pilha no centro. Compras mostram verso; metadados públicos limitados e numerados não contêm cartas secretas. Até seis descartes permanecem visíveis. Perspectiva da mão fica estável até escolha explícita. Movimento reduzido desliga voos sem bloquear o motor.

### Verificação final e critérios de aceite E7

| Verificação | Resultado |
| --- | --- |
| npm run check | Saída 0, versão final; registro em .cache/qa/e7-check-final.log. |
| Lint / tipos / build | Aprovados; shared, motores, servidor, React e testes compilados. |
| Vitest | 174 aprovados: 143 unitários e 31 integração, 16 arquivos. |
| E2E desenvolvimento | 50 aprovados, Chromium desktop e Pixel 7 em paisagem emulado. |
| E2E produção | Os mesmos 50 aprovados usando frontend/backend compilados. |
| Total automático | 274 casos aprovados entre Vitest e os dois modos E2E. |
| Sucessão real em LAN | Dois contextos independentes em 192.168.1.3:5173: ausência observada em 30.174 ms; sucessão em 60.190 ms após fechamento da página host; retorno do antigo host sem mãos privadas. Sem comando para provocar o vencimento. |
| Visual e som LAN | Viewports 1440×900 e 915×412 revisados; sem overflow horizontal ou pageerrors. Web Audio real gerou 4 fontes tonais no host e 6 no convidado no roteiro de QA; efeito/mute/volume persistido também verificados em E2E. Música/MP3 ausentes. |
| Privacidade/administração | Testes de takeover, queda, aprovação, mão abandonada, cohost sem poder antecipado, transferência nos dois jogos, bloqueio/liberação e remoção do canal aprovados. |
| Troca / concorrência | Troca confirmada preserva sala/código/membros, cancela/reembolsa gold incompleto e impede revisão obsoleta; ações concorrentes não duplicam efeitos. |

R-01–R-15 concluídas. Evidências LAN são de navegadores no próprio computador, não de novo teste físico no celular. Salas de QA encerradas; servidor do usuário preservado. Capturas/logs ficam ignorados em .cache/qa. Tempos observados são amostras de QA, não garantia de latência. Próximo passo: validação do usuário, depois autorização específica para E8.

Problemas encontrados e corrigidos: limpeza de StrictMode cancelava a distribuição inicial; primeiro teste de voo selecionava a animação anterior de outro ator, corrigido para conferir o jogador de origem; expiração que concluía última mão do 21 podia deixar prazo vencido residual, corrigido e coberto por teste que exige ausência de novo agendamento/revisões. Projeções privadas pós-transferência são verificadas no servidor, sockets reais e navegador.

Limites preservados: estado de sala continua em memória; bloqueio é de sessão, sem identificação de pessoa fora dela; sem novo teste físico no celular ou teste de carga. F-01 remoto privado depende de autorização separada. Não houve commit/push, publicação ou alteração externa. E8 exige nova autorização; música retirada não deve ser reintroduzida.

## Entrega 8 — implementação local e aceite aberto em 21/11/2026

Autorização: usuário pediu começar E8 e a troca automática/painel privado da Runa; depois pediu entrada no topo, Confraria Arcade e cinco novos anúncios. O pedido posterior substitui seleção manual estável da E7. PRD/ROADMAP/PROGRESS consultados. Música continua retirada. Nenhum jogo futuro foi implementado.

Entregue: seleção automática por turno, consulta manual temporária, banner de mão, todas as mãos autorizadas no painel exclusivo do mestre, perspectiva/assentos fixos e apenas o ator físico ativo; controle perdido na transferência. Avisos de queda/retorno e tentativa manual por capacidade; efeitos de vitória/derrota também para NPC controlado. Marca/header/título/API e entrada por código no topo consistentes; dez anúncios separados dos dois gameIds aceitos.

Segurança: rate limit antes do parse, incluindo payload inválido/sem ack; IP/socket/criação e tetos de conexões/sessões/salas configuráveis; takeover ativo no teto; origem exata; CSP/cabeçalhos de produção; publicação restrita ao canal em vez de varrer todos os sockets. Auditorias npm completa/execução: zero vulnerabilidades na consulta de 21/11/2026. SECURITY.md descreve limites e modelo, sem inventar TTL ou confiar em forwarded IP.

Verificação final: npm run check saída 0 em .cache/qa/e8-release-check.log: 198 Vitest em 21 arquivos (155 unitários, 43 integração), 64 E2E desenvolvimento e 64 produção, 326 casos. Desenvolvimento nativo Node 24 e build de produção verificados. Após os últimos ajustes cosméticos do editor, lint/build web e 18 E2E focados por modo passaram novamente; smoke ampliado passou com cadastro/login/logout/exclusão no entrypoint real.

Carga: 10/50/100/200/500/1000 conexões sem erros; última etapa 50 salas, 5.000 pings, 245 ações, p95 de ping 51,57 ms e ação 115,36 ms, pico RSS 152 MB. Gerador/servidor separados no mesmo computador, não capacidade comprovada em rede real. Métricas, método e diagnóstico em LOAD_TEST_RESULTS.md.

QA LAN no próprio computador: mestre e humano em contextos independentes, painel exclusivo, áudio real e zero pageerrors; 1440×900, 915×412 e 667×375 revisados. Dez mãos/70 cartas privadas e nove assentos conferidos; sem overflow ou nomes sobre a mão principal nas duas telas menores. Paleta escurecida/contraste amostrado, foco e movimento reduzido revisados. Capturas e logs ignorados em .cache/qa.

Problemas corrigidos durante verificação: parâmetros de construtor não apagáveis pelo Node nativo (substituídos e erasableSyntaxOnly ativado); aviso de turno cortado; decoração/nomes encostando em cartas; nomes indistinguíveis na mesa cheia; avatar local indevidamente ativo quando controlando NPC; consulta de mão abandonada persistindo; teste de queda esperando botão que foi corretamente removido ao limpar dados privados; observação de voo que dependia de janela curta de animação (agora observa a criação da animação).

P-01–P-13 e P-15 atendidos localmente, considerando P-04 cancelado pelo usuário. P-14 parcial: workflow push/PR Linux/Windows com ações fixadas por SHA e privilégios mínimos pronto; comandos locais aprovados, nenhum runner remoto executado. P-16 pendente: usuário relatou troca de mão funcionando no PC e falha de acesso no celular. Ainda falta sessão em dois aparelhos reais com 21/Runa/NPC/privacidade. Não declarar E8/MVP concluído enquanto esses critérios estiverem abertos. Sem commit/push, criação de remoto, deploy, firewall ou alteração externa.

## Continuação autorizada durante a ausência do usuário

Usuário pediu guardar perguntas, incorporar controles à mesa, tentar personalização/cadastro opcional com foto e planejar melhorias dos dois jogos voltadas a sessões de RPG. Implementados botões flutuantes dentro do playfield, perfil local e cadastro real opcional com identificador/senha, miniatura, login em outro navegador no mesmo servidor, edição, logout e exclusão. Conta usa .data/accounts.sqlite (ignorado), separada de token de participante/mãos/papéis/gold. Entrada rápida por apelido preservada; login não restaura mão abandonada. ACCOUNTS.md explica armazenamento, limites, backup e ausência de recuperação por e-mail.

Testes adicionais cobrem JPEG/tamanho/SVG, storage bloqueado, miniaturas públicas por identificador, cadastro/senha/origem/limites/persistência/revogação/expiração/dispositivos, foto entre navegadores e exclusão. Produção inicialmente bloqueou a prévia blob de imagem; corrigido img-src da CSP para self/data/blob, mantendo scripts restritos. Aviso de turno do 21 dividido e avatar em paisagem também corrigidos.

NEXT_STEPS.md propõe etapas jogáveis de clareza, personalização, 21, Runa e continuidade; não inicia jogos Em breve. PENDING_DECISIONS.md guarda rede/celular, aceite físico, remoto/CI, recuperação por e-mail, hospedagem, identidade entre aparelhos e retratos por personagem. Não serão solicitadas respostas durante a ausência. LAN_DIAGNOSTIC.md registra roteiro sem mudar firewall/roteador.

Fechamento local desta continuação: npm run check saída 0; 198 Vitest + 64 E2E dev + 64 E2E produção = 326 casos. Regressão cosmética adicional: 18 E2E por modo, lint e build web aprovados. Smoke de produção incluiu cadastro/login/logout/exclusão e rodada de 21, passou e apagou sua conta/sala de QA. Perfil/início em 375×812 e dez mãos em 915×412/667×375 sem overflow/pageerrors/sobreposição de nomes. Repetição de carga até 1.000 conexões sem erro: ping p95 29.53 ms, ação p95 66.14 ms, RSS 157 MB; limitações em LOAD_TEST_RESULTS.

Próximo passo dependente do usuário: teste físico/acesso ao celular, autorização de remoto/CI e decisões futuras de PENDING_DECISIONS. Plano de aprimoramento preparado; nenhuma nova regra de cartas ou jogo futuro começou. Servidor local de desenvolvimento permanece disponível; salas de QA fechadas. Toda escrita ficou dentro de confrade-arcade.

## Correção de ritmo e identificação das mãos — 21/11/2026

Pedido: o usuário não conseguia ver a carta antes de estourar nem identificar a mão controlada; pediu desacelerar Runa e sugeriu câmera entre personagens. Implementada máquina de apresentação com 2,2 s de leitura, 850 ms de câmera e 300 ms de entrada; Continuar adianta a leitura. Nenhuma carta antiga é guardada: a mão exibida vem da projeção autorizada mais recente. Timers visuais são cancelados/validados por escopo, geração e fase; perda de conexão/papel remove mãos imediatamente.

21 ganhou faixa de identidade com personagem, tipo, número da mão dividida, total/estouro e gold; consulta manual dura só a vez atual. Perspectiva física agora é estável também no 21. Runa recebeu voos mais lentos, penalidade depois do descarte, espera pela distribuição inicial e correção de sobreposição entre descarte e faixa de mão em altura intermediária. Aviso de transição reutiliza a área dos controles. Movimento reduzido retira deslocamentos e mantém a leitura. Relógio e regras continuam autoritativos, sem pausa implícita.

Verificação final aprovada: lint, tipos e build; 203 Vitest (160 unitários/43 integração, 22 arquivos); 68 E2E desenvolvimento e 68 E2E produção, total 339 casos. Smoke de produção passou com rodada de 21 e cadastro/login/logout/exclusão no entrypoint real. O primeiro check detectou sobreposição inicial da Runa em celular; corrigida e repetida toda a suíte por etapas até saída 0. Não houve alteração de motor/backend nesta correção. Registro em .cache/qa/hand-camera-verification.json.

Novos testes cobrem retenção da carta que estourou/total 27, translação real da câmera, identificação de personagem/índice dividido, assentos estáveis, descarte antes da troca, movimentos reduzidos, atualização de destino e cancelamento por perda de autorização/rodada/conexão. Teste de apresentação confere voo de descarte de pelo menos 900 ms. Campeonatos continuam testados com NPCs e pontos; usam movimento reduzido para focar regras, enquanto o roteiro de câmera usa movimento integral.

Capturas de estouro/Runa desktop e paisagem revisadas. QA local extra com dez mãos em 915×412/667×375: zero sobreposições de nomes sobre a mão e zero overflow. Endpoint local respondeu HTTP 200; dev permanece rodando. Sem novo teste físico no celular e sem mudança no estado pendente de P-14/P-16.


## Reformulação efetiva das partidas — 29/11/2026

Anexo solicitado pelo usuário aplicado. O-01 a O-09 concluídos localmente: composição de taverna, assentos por densidade, ações na cena, administração retrátil, relógio integrado, cartas próprias, fila pública de coreografia, voos de compras/descarte/distribuição, revelação, reordenação da mão, efeitos de Runa e resultados/valores do 21. Sons originais sincronizados com ações e volume/mute preservados. Música continua removida. Nenhuma mudança de motor, regra ou protocolo.

A seleção acompanha o ator sem espera de animação. HandRecap permite ler a mão anterior com a carta que estourou; só usa projeção privada atualmente autorizada. Câmera move a superfície e mantém assentos estáveis. Cancelamento por escopo/conexão/papel, deduplicação, histórico limitado e reconciliação de rede foram testados. Preservados todos os controles anteriores e o painel privado do mestre.

Resultado: 216 Vitest (173 unitários/43 integração, 23 arquivos), 84 E2E dev + 84 produção = 384 casos aprovados. Lint sem avisos, tipos estritos, builds web/servidor e smoke pelo entrypoint de produção aprovados. 2/4/10 participantes nos dois jogos em 1440×900, 915×412 e 667×375; capturas revisadas e geometrias/nome/overflow medidos. Detalhes, correções e limites em OVERHAUL.md. Registro local em .cache/qa/overhaul-verification.json.

Concluído este recorte de apresentação. Próximos passos: validação visual/jogável pelo usuário e pendências externas P-16/P-14/F-01 já registradas. Não iniciar outro jogo ou alterar regras automaticamente. Dev mantido em http://localhost:5173 (HTTP 200 de frontend e saúde conferidos).
