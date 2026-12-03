# Entrega 5 — execução e aceite

Registro histórico da E5: a música foi removida por pedido posterior na E7. Seguir as decisões prevalecentes do PRD.

Status em 21/11/2026: sequência implementada e critérios verificados; npm run check aprovado, com 121 testes Vitest e 30 E2E em cada modo, total 181. Evidências e limitações em PROGRESS.md. E5 disponível para validação do usuário, E6 não iniciada.

Autorização: usuário solicitou começar E5 em 20/11/2026. PRD, ROADMAP, PROGRESS e trechos pertinentes da especificação original consultados antes do início. Respostas recebidas aprovaram a proposta com personalização pelo anfitrião e gold informado individualmente, preservando jogo sem apostas. Regras efetivas em BLACKJACK_RULES.md; histórico em E5_RULES_PROPOSAL.md. Não iniciar E6.

## Preparação independente de regras

- Separar cards (baralho/pontuação), round (redução), views (projeções), types e fachada pública dentro de game-21; manter API pública E4 e GameModule.
- Reexecutar testes determinísticos, permissões, privacidade e navegadores de E1–E4.
- Garantir que modificar DTOs não modifique o estado interno e que falha de compra não aplique parcialmente uma ação.

## Sequência executada após aprovação

1. **BA-01/03/05/07/12:** configuração validada e congelada, partida distinta de rodada, competitivo/pontos e encerramentos, presets no lobby, placar e fim na mesa. Uma modalidade configurável deve terminar ponta a ponta antes de adicionar a próxima.
2. **BA-02/04/06:** múltiplas mãos, dobrar/dividir, valores e saldos exatos, eliminação; ações legais projetadas pelo servidor e habilitadas na UI.
3. **BA-08–11:** NPCs manuais com controlador autorizado, vagas reais e seleção de mão; banca manual sem segredos de adversários.
4. **BA-13:** prazo autoritativo, cancelamento de tarefas obsoletas, pulo administrativo e regressões de corrida com jogadas/saída/encerramento.
5. **BA-14:** matriz abaixo, documentação de uso/configuração e verificação completa. Corrigir falhas antes de marcar E5 concluída.

## Fronteiras técnicas

- Shared: esquemas estritos de configuração, estado público de partida, mãos autorizadas, ações específicas e erros. Nunca aceitar cartas, saldo, resultado ou ator forjado pelo cliente.
- Game-21: regras puras e determinísticas; baralho/relógio fornecidos pelo servidor. Separar pontuação, economia e lifecycle, evitando regras no React.
- Server: autorizar host/controlador por sessão, persistir somente em memória, validar revisão/ID, deduplicar ações, publicar apenas projeções autorizadas.
- Web: manter lobby simples e mesa em viewport completo; configurações no lobby, ações por mão na mesa e detalhes retráteis. Preservar música e movimento reduzido.
- Preferências persistidas, expulsão, sucessão/cronômetros de ausência e troca para Descarte pertencem a E7/E6.

## Matriz de aceite

| Área | Evidência exigida |
| --- | --- |
| Modalidades | Contra banca e competitivo encerram uma partida entre dois clientes; min/max validados |
| Pontuação | Natural, 21 comum, empate, estouro, divisão e dobro consistentes |
| Moedas | Débito, prêmio, devolução, cancelamento e saldo insuficiente; nenhum saldo negativo ou pagamento duplicado |
| Encerramento | Limite de rodadas, eliminação, manual e mínimo insuficiente; placar congelado ao terminar |
| Dividir/dobrar | Ações habilitadas/desabilitadas, duas mãos, ases, custo/limite e vez correta |
| NPCs | Host com mão própria e dois NPCs; convidado não controla/não vê cartas; limite total 10 |
| Banca manual | Apenas host e ações legais; nenhuma mão humana indevida ou carta antecipada |
| Prazo | Expiração determinística, limite configurado, comando concorrente e tarefa obsoleta sem efeito |
| Rede/segurança | Repetição, revisão antiga, payload forjado, reconexão/saída sem vazamento ou saldo reinicializado |
| UI | Desktop/paisagem, configurações sincronizadas, ações claras, teclado e lateral retrátil |
| Regressões | npm run check aprovado, incluindo E2E de desenvolvimento e produção |

Nenhuma BA está concluída apenas por existir estrutura técnica ou proposta. Atualizar ROADMAP e PROGRESS com os resultados efetivamente obtidos.
