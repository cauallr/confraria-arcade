# ROADMAP — CONFRARIA ARCADE
## Visibilidade e revelação no 21 - 07/12/2026

- [x] Duas primeiras cartas, demais ocultas e sem envio de total real.
- [x] Revelação nunca/por rodada/fim da partida, com resumo de mãos e resultados.
- [x] Validar 473 casos, lint, tipos, build, smokes e resumo visual em desktop/celular.
- [x] Publicar e verificar online (312ffd8; três clientes, privacidade e resumo final conferidos).


## Turnos contra a banca - 07/12/2026

- [x] Alternância de uma ação por jogador e banca, no modo simples/personalizado/manual.
- [x] Parada em 17/estouro, retorno aos ativos e prazo por nova vez.
- [x] Validar 455 casos, lint, tipos, build e verificações de produção/Render.
- [x] Publicar e verificar a versão online (ef0ca39; alternância simples/personalizada confirmada com espectador).

## Ajuste de regras da Runa - 07/12/2026

- [x] Compra normal permite jogar qualquer carta válida da mão ou passar; não encerra a vez havendo jogada.
- [x] +4 livre na própria vez, independente de cartas da cor atual; acúmulo segue o lobby.
- [x] Validar regressão (283 casos), lint, tipos, build e smoke:render.
- [x] Enviar e publicar o ajuste, verificando o serviço externo (b420bcd; compra e descarte de carta anterior confirmados online).

## Revisão dos jogos existentes - 07/12/2026

- [x] 21 competitivo com uma ação por participante, alternância circular e renovação de prazo por vez.
- [x] Condições de vitória mais perto de 21/somente 21 e cartas abertas/escondidas aprovadas e implementadas.
- [x] Escolha da modalidade explícita no lobby; servidor limita controle mesmo com cartas abertas.
- [x] Ordem circular dos assentos da Runa, numeração e destaque da vez em todas as perspectivas.
- [x] Letreiro de Última carta, coringa colorido e seleção de cor vinculada à ação autorizada.
- [x] Concluir regressão (436 casos), build, verificações de produção/Render e revisão visual.
- [x] Publicar a versão corrigida e verificar o serviço externo (0b1099b; três clientes, interface e privacidade aprovados).

Não é uma nova entrega nem encerra os aceites externos anteriores da E8.

## Preparação da hospedagem - 03/12/2026

- [x] Blueprint Render Free, origem HTTPS exata, cookies seguros e contas em memória com aviso.
- [x] Exportação de fontes sem dados privados e testes de configuração/isolamento.
- [x] Guia de implantação e atualização manual entre sessões de RPG.
- [x] Enviar ao repositório privado autorizado (F-01), primeiro deploy Render Free e verificação externa com três clientes.
- [ ] Completar CI Windows (Linux aprovado; P-14 parcial).
- [ ] Partida em dois aparelhos físicos usando a URL pública (P-16).

Esta preparação não cria outra entrega nem encerra os aceites externos da E8.

Fonte: especificação oficial v1.0 de 20/11/2026. As oito entregas, IDs, tarefas e definições de pronto abaixo foram transcritas do backlog. Consulte PRD e PROGRESS antes de iniciar cada entrega.

E1–E7 implementadas e verificadas. E8 autorizada em 21/11/2026, implementada e validada localmente, com aceite externo aberto. Inclui os pedidos posteriores de controle automático/painel privado da Runa, marca Confraria Arcade, entrada no topo e mais cinco anúncios (dez no total). Limites de segurança, carga e CI foram revisados. Pendências de aceite físico/CI remota registradas em PROGRESS. Não declarar lançamento completo sem essas evidências. Tarefas originais/IDs permanecem; música foi retirada pelo usuário.

E1 → E2 → E3 → E4. E5 e E6 dependem da E4 e podem evoluir independentemente. E7 depende de E2/E5/E6; E8 consolida E1–E7. Testes e privacidade acompanham cada feature desde sua introdução.
## Entrega 1 — FUNDAÇÃO JOGÁVEL
Dependências: nenhuma.
Objetivo: aplicação web acessível em LAN com frontend e backend conectados.
Tarefas:
- [ ] F-01 Criar repositório privado e estrutura de monorepo.
- [x] F-02 Configurar npm workspaces, TypeScript e scripts.
- [x] F-03 Inicializar React e Vite.
- [x] F-04 Inicializar servidor HTTP Node.js.
- [x] F-05 Integrar Socket.IO entre frontend e servidor.
- [x] F-06 Criar página inicial provisória.
- [x] F-07 Configurar escuta e endereço LAN apropriados para teste na rede.
- [x] F-08 Criar scripts npm: dev, build, test, lint (e typecheck recomendado).
- [x] F-09 Configurar Vitest, Playwright e workflow básico GitHub Actions.
- [x] F-10 Documentar instalação, execução, LAN e solução de problemas.
Definição de pronto:
- npm instala dependências e inicia frontend/backend por scripts documentados;
- uma máquina e um segundo dispositivo na mesma LAN conseguem abrir o site;
- ambos exibem status de conexão Socket.IO;
- build, checagem de tipos e testes iniciais passam;
- nenhum código fora da pasta do projeto é modificado pelo projeto.

## Entrega 2 — SALAS MULTIPLAYER
Dependências: E1.
Objetivo: lobby provisório com criação e entrada em salas sincronizadas.
Tarefas:
- [x] S-01 Definir modelo e IDs/códigos de sala únicos.
- [x] S-02 Gerar identidade temporária persistida no navegador.
- [x] S-03 Identificação por apelido sem login.
- [x] S-04 Criar sala livremente.
- [x] S-05 Entrar por código ou link.
- [x] S-06 Limitar sala a 20 pessoas.
- [x] S-07 Sincronizar membros, status e presença.
- [x] S-08 Distinguir anfitrião, jogador aprovado e espectador.
- [x] S-09 Implementar solicitações automáticas e decisão do anfitrião (fluxo base).
- [x] S-10 Sair voluntariamente e encerrar sala.
- [x] S-11 Validar códigos e comandos no servidor.
- [x] S-12 Criar testes de múltiplos sockets/navegadores.
Definição de pronto:
- anfitrião cria sala e obtém código/link;
- convidados entram e aparecem em tempo real, primeiro como espectadores;
- anfitrião visualiza e decide solicitações;
- limite de 20 é validado no servidor;
- não é necessário atualizar página para ver membros novos;
- testes de integração com ao menos duas conexões passam.

## Entrega 3 — LOBBY MEDIEVAL INTERATIVO
Dependências: E2.
Objetivo: transformar o fluxo de sala em experiência visual medieval.
Tarefas:
- [x] L-01 Design system medieval: cores, fontes, elementos reutilizáveis.
- [x] L-02 Catálogo de jogos e CTAs para criar/entrar em sala.
- [x] L-03 Cena ilustrada da taverna.
- [x] L-04 Hotspots clicáveis/toque em mesas e objetos.
- [x] L-05 Nomes e papéis dos membros.
- [x] L-06 Painel de anfitrião.
- [x] L-07 Selecionar jogo no lobby.
- [x] L-08 Visualizar mesas, vagas e espectadores.
- [x] L-09 Responsividade para celular em paisagem.
- [x] L-10 Aviso para girar quando área útil insuficiente.
- [x] L-11 Transições de catálogo → lobby → mesa.
- [x] L-12 Testes de navegação por mouse/touch.
Definição de pronto:
- visitante navega do catálogo a uma sala ilustrada interativa;
- participantes veem a mesma seleção do anfitrião em tempo real;
- lobby não exige movimentação 2D livre ou 3D;
- telas principais são utilizáveis em desktop e celular horizontal.

## Entrega 4 — 21 BÁSICO + GAME CORE
Dependências: E2, E3.
Objetivo: primeira partida de cartas realmente jogável pela rede.
Tarefas:
- [x] B-01 Contrato base de jogo e sua ligação à sala.
- [x] B-02 Baralho e embaralhamento autoritativos.
- [x] B-03 Estado público e cartas privadas por identidade.
- [x] B-04 Distribuição de cartas.
- [x] B-05 Pontuação com Ás valendo 1 ou 11.
- [x] B-06 Pedir carta e parar.
- [x] B-07 Dealer automático simples.
- [x] B-08 Resolver blackjack, estouro, empate e vencedor básico.
- [x] B-09 Turnos e comandos sincronizados pelo Socket.IO.
- [x] B-10 UI de mesa e cartas.
- [x] B-11 Reinício de mão/rodada.
- [x] B-12 Testes de regras, privacidade e sincronização.
Definição de pronto:
- ao menos dois clientes reais finalizam uma partida de Blackjack básico;
- cada um visualiza somente dados privados autorizados;
- servidor rejeita jogadas inválidas e fora do turno;
- testes determinísticos de regras passam.

## Entrega 5 — 21 COMPLETO
Dependências: E4.
Objetivo: todas as modalidades e opções aprovadas do jogo 21.
Estado: implementada e verificada; regras e ajustes aprovados explicitamente. Matriz de aceite em E5_IMPLEMENTATION.md, resultados em PROGRESS. Aguardando validação do usuário, sem iniciar E6.
Tarefas:
- [x] BA-01 Modo competitivo entre jogadores.
- [x] BA-02 Dobrar e dividir pares, quando habilitados.
- [x] BA-03 Sistema de pontos e cálculo de resultados.
- [x] BA-04 Moedas virtuais sem valor real, limites e saldos.
- [x] BA-05 Encerramento por quantidade de rodadas.
- [x] BA-06 Encerramento por eliminação.
- [x] BA-07 Encerramento manual pelo anfitrião.
- [x] BA-08 Dealer manual operado pelo anfitrião.
- [x] BA-09 Criar múltiplos NPCs manuais na mesa.
- [x] BA-10 Alternar controle do anfitrião entre mãos próprias e NPCs.
- [x] BA-11 Aplicar limite de 10 vagas inclusive aos NPCs.
- [x] BA-12 Presets e configurações avançadas.
- [x] BA-13 Temporizador de turno e intervenção administrativa.
- [x] BA-14 Testar modalidades e combinações de configuração suportadas.
Definição de pronto:
- modos contra dealer e competitivo funcionam;
- dealer manual e automático não revelam cartas indevidas;
- NPCs controlados manualmente jogam em vagas reais;
- pontuação/moedas fictícias/encerramentos dão resultados consistentes;
- número de participantes respeita limite e regras da modalidade.

## Entrega 6 — UNO-LIKE COMPLETO
Dependências: Game Core da E4; integração com sala da E2.
Objetivo: segundo minijogo multiplayer integrado sem copiar infraestrutura.
Estado: implementada e verificada em 21/11/2026; regras aprovadas com opções no lobby. Nome autoral Última Runa. Motor separado em game-uno; usa sala/sessão/transporte/timer existentes. Validada pelo usuário; E7 autorizada posteriormente.
Tarefas:
- [x] U-01 Baralho original de cores, números e efeitos.
- [x] U-02 Distribuição de mãos privadas.
- [x] U-03 Descarte legal por cor ou valor, conforme regras aprovadas.
- [x] U-04 Compra de cartas.
- [x] U-05 Inversão da direção.
- [x] U-06 Pular turno.
- [x] U-07 Cartas especiais +2, +4 e escolha de cor.
- [x] U-08 Empilhamento +2/+4 configurável.
- [x] U-09 Anúncio de última carta e penalidade configurável.
- [x] U-10 Regra apropriada para 2 jogadores.
- [x] U-11 Vitória na mão única por esvaziamento.
- [x] U-12 Campeonato por pontuação.
- [x] U-13 Presets e ajustes avançados.
- [x] U-14 Ações administrativas e suporte a NPCs manuais.
- [x] U-15 Testes de baralho, efeitos, pontuação, privacidade e vitória.
Definição de pronto:
- partidas com 2 a 10 participantes ativos, considerando NPCs, terminam;
- regras configuradas são reproduzidas corretamente pelo servidor;
- espectadores não recebem mãos privadas;
- campeonato e partida única são demonstrados;
- nenhum núcleo de sala ou de sockets precisou ser copiado para o módulo.

## Entrega 7 — RESILIÊNCIA, ADMINISTRAÇÃO E TROCA DE JOGOS
Dependências: E2, E5 e E6.
Objetivo: fluxos completos de reconexão, transferência e intervenção.
Estado: concluída e verificada em 21/11/2026; 174 testes Vitest e 50 E2E por modo dev/produção, QA visual/LAN e sucessão real. Políticas confirmadas em PRD.
Tarefas:
- [x] R-01 Ausência após 30 s desconectado.
- [x] R-02 Preservar identidade de navegador.
- [x] R-03 Nova aba assume a conexão ativa anterior.
- [x] R-04 Retomar dados privados somente após autorização apropriada.
- [x] R-05 Exigir aprovação para reingresso como jogador.
- [x] R-06 Entrada apenas na próxima mão/partida compatível.
- [x] R-07 Sucessão automática após 60 s sem anfitrião.
- [x] R-08 Coanfitrião tem prioridade; depois membro ativo mais antigo.
- [x] R-09 Expulsar e bloquear sessão expulsa de reentrar sem autorização.
- [x] R-10 Desativar jogador (remover da partida), reativar mediante fluxo correto.
- [x] R-11 Troca de jogo ativo exige confirmação e encerramento da partida.
- [x] R-12 Preservar sala/código/membros ao mudar de jogo.
- [x] R-13 Persistir preferências de regras no navegador do anfitrião.
- [x] R-14 Concorrência de ações, saídas durante turno e falhas de conexão.
- [x] R-15 Testes E2E/integração de reconexão, sucessão e administração.
Definição de pronto:
- reconectar, mudar de aba, remover, reativar e transferir anfitrião não
  corrompe salas/partidas nem expõe dados secretos;
- troca entre UNO-like e 21 preserva sala e mantém conexões;
- comportamentos de ausência/turnos são determinísticos e testados.

## Entrega 8 — POLIMENTO, SEGURANÇA E LANÇAMENTO DO MVP
Dependências: E1–E7.
Objetivo: versão completa, apresentável e testada para sessões reais.
Estado: implementação local validada; P-16 exige validação física e P-14 tem configuração pronta, sem execução remota comprovada.
Tarefas:
- [x] P-01 Finalizar arte e identidade visual medieval.
- [x] P-02 Animações de cartas e de turnos. **Distribuição, compra e descarte da Runa antecipados por pedido na E7; consolidar polimento na E8.**
- [x] P-03 Efeitos de vitória, derrota e feedback.
- [x] P-04 ~~Música ambiente com opção de ativar/desativar.~~ **Resolvida por retirada explícita do usuário em 21/11/2026; não implementada/reintroduzida.**
- [x] P-05 Efeitos sonoros com opção independente. **Antecipação expressamente autorizada junto da E7; revisar no aceite final da E8.**
- [x] P-06 Avisos de queda/retorno de conexão.
- [x] P-07 Revisar responsividade em celular horizontal.
- [x] P-08 Acessibilidade, contraste e legibilidade.
- [x] P-09 Autorização e validação em todos os eventos Socket.IO.
- [x] P-10 Rate limits, validação de entrada e erros tratados.
- [x] P-11 Revisar suíte unitária, integração e E2E.
- [x] P-12 Testes de carga progressivos e diagnóstico de gargalos.
- [x] P-13 Build de produção, variáveis de ambiente e scripts de inicialização.
- [ ] P-14 CI validando commits e pull requests. **Configuração/pipeline local prontos; execução remota depende de F-01 autorizado.**
- [x] P-15 Documentação de LAN, execução, configuração e deploy futuro.
- [ ] P-16 Sessão real de validação com jogadores em diferentes dispositivos. **Relato recebido: PC parcialmente confirmado, celular sem acesso; validação física bem-sucedida pendente.**
Definição de pronto:
- 21 e UNO-like funcionando ponta a ponta com todas as opções definidas;
- UI polida e áudio com controle, navegadores desktop/celular suportados;
- testes críticos automatizados verdes e demonstração manual na LAN;
- README e documentação permitem instalar/rodar sem conhecimento prévio;
- builds e configuração de produção não dependem de valores hardcoded.







## Ajustes adicionais autorizados junto da E8

- [x] Controles de 21/Runa incorporados à cena, sem faixa externa inferior.
- [x] Perfil local e cadastro opcional com foto de jogador; entrada anônima preservada, conta separada da sessão do jogo.
- [x] Plano de melhorias dos dois jogos para sessões de RPG em NEXT_STEPS.md.
- [x] Perguntas guardadas em PENDING_DECISIONS.md e diagnóstico em LAN_DIAGNOSTIC.md.
- [x] Cadastro opcional com identificador/senha, SQLite local, login, edição, logout e exclusão; testes de persistência e entre navegadores.
- [ ] Evoluções futuras do cadastro: recuperação por e-mail, hospedagem e eventual vínculo com sessões/personagens exigem decisão.

P-16 recebeu relato de falha no celular e confirmação parcial no PC; ainda não atende à definição de pronto. Estes ajustes não iniciam outro jogo ou uma nona entrega automaticamente.

## Ajuste autorizado — leitura de jogadas e câmera

- [x] Conservar carta/total/estouro antes da troca automática do 21; faixa explícita de personagem e índice da mão.
- [x] Transição temporal compartilhada e movimento de câmera entre mãos controladas nos dois jogos, com Continuar opcional.
- [x] Desacelerar voos/distribuição da Runa e ordenar descarte antes da compra de penalidade.
- [x] Preservar relógio autoritativo, movimento reduzido, assentos físicos e revogação imediata de cartas.
- [x] Concluir a regressão automatizada e revisão visual desta alteração: 203 Vitest, 68 E2E por modo e smoke de produção aprovados; registro em PROGRESS.

Não inicia nova entrega ou muda regras de negócio dos jogos.


## Reformulação autorizada dos jogos existentes — 29/11/2026

Trabalho transversal solicitado pelo usuário; não cria outra entrega ou novo jogo. A revisão temporal de 21/11 acima é substituída pela apresentação sem bloqueios de comandos descrita no PRD vigente.

- [x] O-01/O-02 Auditoria e direção visual documentadas em OVERHAUL.md.
- [x] O-03 Composição de taverna, assentos por densidade, identidade, relógio e ferramentas separadas.
- [x] O-04 Adaptador público e fila cancelável/deduplicada; ações e relógio independem de animação.
- [x] O-05 Compras/revelação, totais, resultados e gold do 21; resumo da carta que estourou.
- [x] O-06 Distribuição, descarte espacial, reordenação da mão e efeitos especiais da Runa.
- [x] O-07 Materiais/cartas originais, microinterações, feedback inválido e efeitos sonoros.
- [x] O-08/O-09 Regressão multiplayer e revisão visual: 216 Vitest + 84 E2E por modo, builds/lint/tipos/smoke aprovados; evidências em OVERHAUL/PROGRESS.

P-14/F-01 e P-16 não são encerrados por essa reformulação local.
