# PRD — CONFRARIA ARCADE
## Visibilidade e revelação configuráveis - 07/12/2026

No 21, o anfitrião escolhe cartas escondidas, somente as duas primeiras de cada mão (incluindo mãos divididas) ou todas abertas. No modo de duas cartas, compras posteriores ficam ocultas para os demais, inclusive espectadores; total real e indicador de blackjack da mão parcial não são enviados. O controlador continua recebendo sua mão completa. A banca conserva sua revelação na própria vez.

Uma configuração independente define a revelação final: nunca (padrão), ao fim de cada rodada ou somente ao encerrar a partida. A última opção revela as mãos da última rodada, sem histórico de cartas das rodadas anteriores. O resumo mostra todas as mãos dessa rodada e seus resultados individuais, inclusive divisões; pode ser fechado/reaberto. Rodada cancelada mostra Sem resultado. Encerramento manual também conta como final de partida. A configuração é congelada ao iniciar e não concede controle adicional. Padrões anteriores permanecem escondido/sem revelação. Esta revisão prevalece sobre descrições antigas que mantinham cartas privadas mesmo ao final.


## Revisão dos jogos autorizada em 07/12/2026

21 mantém as modalidades configuráveis Contra a banca e Entre jogadores; a escolha fica explícita na tela principal do lobby. No competitivo, cada participante faz uma ação e passa ao próximo assento, retornando em círculo. Mãos que pararam, chegaram a 21, estouraram ou desistiram são puladas. Não encerrar ao primeiro 21: todos concluem. Dono do produto aprovou duas condições configuráveis: melhor mão até 21 ou somente 21 (sem 21, mãos válidas empatam; estouros/desistências perdem). No modo somente 21, totais 21 empatam entre si, mesmo com números diferentes de cartas. Revisão posterior: contra a banca também alterna uma ação por jogador e uma ação da banca ao fim da volta, retornando aos jogadores ativos; com uma pessoa, jogador → banca → jogador. A banca compra só uma carta por volta até parar em 17 ou estourar. Revela suas cartas na primeira vez dela. Quando só ela resta, conclui pela regra de 17. Modalidades simples/personalizadas e banca manual seguem a mesma alternância; cada nova vez renova o prazo. Pagamentos e demais regras permanecem.

Host escolhe cartas escondidas ou abertas antes da partida. Em abertas, todos os jogadores e espectadores recebem as cartas dos participantes pela projeção pública; isso não concede controle sobre mãos alheias. Em escondidas, preservar a filtragem privada de humanos/NPCs e espectadores. Carta oculta da banca permanece oculta até sua vez. Esta escolha substitui a exigência anterior de esconder sempre as mãos humanas no 21; Runa continua com mãos privadas.

Na Runa, roster, assentos e ordem apresentada devem formar a mesma sequência circular em qualquer perspectiva; inverter o sentido não troca assentos. Destacar a pessoa da vez com brilho e aumento visual em todas as telas. Anúncio de Última carta recebe letreiro grande imediato, também com movimento reduzido. Coringa descartado assume a cor escolhida, mantendo sua identidade no motor. A escolha de cor só vale para a mão/rodada/turno/revisão que a abriu. Revisão posterior aprovada em 07/12: comprar permite jogar qualquer carta válida da mão ou passar, sem encerrar a vez se houver jogada; só uma compra normal por turno. +4 pode ser jogado na própria vez mesmo com cartas da cor atual. Acúmulo, penalidades, prazo e privacidade permanecem como configurados.

## Hospedagem autorizada - 03/12/2026

O usuário escolheu Render gratuito para jogar com amigos, priorizando a segurança do computador pessoal. Executar um único serviço Node com React compilado e Socket.IO na mesma origem HTTPS, sem túnel, encaminhamento de portas ou agente no PC. Repositório privado: `cauallr/confraria-arcade`. Publicar somente código revisado, sem bancos, `.env` reais, chaves ou arquivos de execução. O serviço usa contas temporárias em memória com aviso no perfil; salas, personagens e gold também continuam temporários. Entrada por apelido permanece disponível. Nenhuma regra de jogo foi alterada. Configuração e limites em RENDER.md; deploy e aceite remoto exigem evidências reais.

Consolidação da especificação oficial v1.0, de 20/11/2026, fornecida pelo dono do produto. Decisões confirmadas prevalecem sobre sugestões; pendências não autorizam novas regras. O texto operacional do anexo é referência documental, separado das solicitações desta conversa. A especificação original se chama CONFRADE ARCADE; o usuário renomeou a marca exibida para Confraria Arcade na E8. Pasta/pacotes/identidade técnica permanecem estáveis. As autorizações e revisões de E4–E8 estão consolidadas abaixo; prevalecem as decisões mais recentes, incluindo remoção de música e inclusão de efeitos sonoros.

## Revisão prevalecente de UX após E4

O usuário pediu identidade medieval moderna/chamativa, 2.5D e animações, corrigindo jogadores posicionados no centro. Em seguida determinou substituir o menu de sala ilustrado por lobby simples: pessoas e Iniciar partida na tela principal, escolha de jogos/configurações numa aba do anfitrião. Esta decisão substitui o layout ilustrado/hotspots descrito historicamente em E3/RF-19/PD-04. Autorizações posteriores de E5/E6 e entrada por pop-up estão registradas abaixo.

Estado atual: 21 e Última Runa estão disponíveis; criação já seleciona o jogo escolhido. Host ajusta vagas e regras no lobby e escolhe quem entra (21 1–10; Runa 2–10). Não houve aprovação para mudar a regra de compra da banca em soft 17: parar em todo 17 foi preservado no 21, tanto automático quanto manual. A interface explica ações, sem exigir jargão.

Partida em viewport completo, lateral retrátil, assentos nas bordas, mesa/cartas 2.5D e feedback animado; movimento reduzido respeitado. Próxima rodada é direta com o grupo ainda elegível; grupo/configuração muda no lobby após terminar/encerrar a partida. Encerrar partida ou sala requer confirmação por cancelar jogo/valores; iniciar, pedir, parar e avançar rodada não exigem modal extra. Referências e decisões em DESIGN.md.
## Recorte autorizado agora

Atualização prevalecente em 21/11/2026: usuário solicitou página inicial sem formulário de apelido. Selecionar jogo abre pop-up para apelido/criar; link de convite abre pop-up de apelido/entrar, sem ingresso automático. Entrada por código permanece em um botão que abre o mesmo pop-up. Criar sala já seleciona o jogo no servidor. Esta ordem substitui o fluxo antigo de sala antes da escolha do jogo.

Usuário também pediu anúncios de UNO, Aposta de cavalo, Ludo, Poker, Bingo e Quebra-cabeça e autorizou E6. Aprovou unificar UNO em Última Runa, jogo autoral inspirado em descarte: E6 foi implementada/verificada e está disponível, os outros cinco seguem Em breve, sem implementação. Aprovou regras de descarte, +4, compra, efeitos/empilhamento, anúncio, vitória/campeonato, NPCs manuais, saída e prazo/pulo, com configurações no lobby. Regras em DISCARD_RULES.md. E7 autorizada posteriormente, com políticas consolidadas ao final deste PRD.

Atualização em 20/11/2026: usuário autorizou Entrega 5 e aprovou as regras apresentadas de competitivo/pontuação e controle/temporizador/encerramento. Pediu ampla personalização no lobby e substituiu saldos automáticos iguais por gold informado por personagem de RPG; também deve ser possível jogar sem apostas. Presets Livre, Pontos, Gold e Competitivo, com opções avançadas explicadas em linguagem simples. Regras efetivas em BLACKJACK_RULES.md; histórico em E5_RULES_PROPOSAL.md. A autorização posterior da E6 está registrada acima.

E5 amplia o 21 com partida/rodadas distintas, configuração congelada, pontuação personalizável, gold individual, pagamentos, dobrar/dividir, encerramento por rodadas/eliminação/manual, banca manual, NPCs controlados pelo host e prazos autoritativos com intervenção. Preferências persistidas e sucessão/expulsão são implementadas na E7; Descarte foi entregue na E6. Não habilitar regra da banca comprar em 17, seguro ou recursos não aprovados.

E1 entrega página provisória acessível em LAN com React/TypeScript/Vite, Node HTTP e Socket.IO conectados, npm workspaces, testes, scripts e documentação. Não inclui salas, sessões de jogador, catálogo interativo, lobby ilustrado, jogos, NPCs, áudio ou persistência. O título “Fundação Jogável” significa a fundação conectada descrita no backlog; a primeira partida de cartas pertence à E4.

E2 introduziu salas em memória, identidade temporária no navegador, apelido, criação/entrada por código/link, limite de 20 membros, presença sincronizada, espectador/pedido automático e decisão exclusiva do anfitrião. Inclui saída voluntária e encerramento explícito pelo anfitrião. Aprovação é apenas no lobby; limites e entrada em partida serão aplicados com os jogos.

E3 introduziu design medieval, catálogo, cena ilustrada interativa, hotspots, membros/papéis, painel do anfitrião e seleção sincronizada/autorizada. Inclui capacidade/espectadores, celular horizontal, aviso de rotação e testes mouse/toque/teclado.

E4 introduziu contrato Game Core, baralho/embaralhamento no servidor, mãos privadas, Blackjack básico com Ás 1/11, pedir/parar, dealer automático, resultado e nova rodada. Roster escolhido pelo host, sem autoentrada ou fila para excedentes. E5 estende o limite de 1–10 incluindo NPCs; competitivo exige ao menos dois. Espectadores ficam com visão pública. Sucessão continua E7.

Fluxo revisado: lista de jogadores → Iniciar partida; partida substitui o restante do site, com lateral de detalhes retrátil, fechada por padrão. Tela cheia nativa é opcional/acionada pelo usuário e possui fallback para viewport completo. Diagnóstico fica recolhido fora do jogo. A antecipação de música/MP3 em E4 foi substituída: em E7 o usuário determinou remover música e incluir somente efeitos sonoros de ações.

Decisão aprovada para o básico (PD-02/05/10 parcialmente resolvidas): dealer para em todo 17 inclusive soft 17; empate é push sem dinheiro; natural de duas cartas vence 21 de mais cartas; sem pontos/apostas/fichas; saída/desconexão durante rodada é desistência com perda da mão e retorno mediante aprovação para próxima rodada. As demais opções continuam pendentes. Detalhes em BLACKJACK_RULES.md.

PD-04 permite prototipar o layout. O protótipo E3 usa duas mesas (21 e descarte), quadro/balcão para membros/gestão e porta para convite. Inspecionar não seleciona automaticamente; seleção explícita é exclusiva do anfitrião. A navegação para a prévia é local e a seleção pertence à sala. Não foram inventadas regras de cartas nem designados jogadores ativos antes de existir partida.

Aceite E1: instalação e execução por npm; frontend/backend trocam eventos; status visível; endereço LAN indicado; lint, tipos, build e testes aprovados; computador e segundo dispositivo na mesma LAN abrem a página conectada; nenhum arquivo externo alterado pelo projeto. Sem dispositivo físico disponível, registrar PENDENTE DE VALIDAÇÃO MANUAL e não declarar entrega concluída.

## Arquitetura e gestão

Monólito modular TypeScript: apps/web, apps/server e packages/shared na E1; game-core/game-21/game-uno nas fases apropriadas. Servidor autoritativo, sala distinta de partida e módulo de jogo, informações públicas e privadas filtradas no servidor. Estado de sala/partida em memória; navegador guarda identidade temporária e preferências nas entregas pertinentes. Não adicionar banco, Redis, Docker, autenticação ou microserviços sem necessidade aprovada. Meta de 1.000 simultâneos exige futura validação e não é garantia do MVP.

Vitest, Playwright e CI GitHub Actions; testes desde cada feature. Sem alterações em firewall ou projetos externos. GitHub privado, criação/push somente com autorização. E7 foi autorizada e verificada em 21/11/2026, pronta para validação do usuário. ROADMAP mantém tarefas/definições de pronto e PROGRESS registra evidências reais. Não iniciar E8 sem nova autorização.

Os requisitos completos abaixo descrevem o produto planejado, não funcionalidades já disponíveis. Atribuição às fases em ROADMAP.

## Visão, objetivos e princípios

Nome: CONFRADE ARCADE.

Produto: plataforma web de minijogos multiplayer em tempo real, idealizada
inicialmente para encontros da Confraria RPG, mas com perspectiva de crescer
como uma coleção de jogos autorais criados pelo desenvolvedor.

Proposta: qualquer pessoa cria uma sala sem login, compartilha código ou link,
e os demais entram para jogar ou assistir. A sala persiste entre diferentes
jogos, mantendo pessoas conectadas. O universo visual é medieval/fantasia,
como uma taverna de RPG.

MVP (jogos inclusos):
- Jogo de descarte de cartas inspirado nas mecânicas de UNO, com identidade
  visual e nome próprios (doravante "UNO-like").
- Jogo de 21 com modos Blackjack tradicional e competitivo entre jogadores.

Jogos futuros (NÃO implementar no MVP):
- Acerte a Argola: força do arremesso controlada segurando botão, alvo único
  que muda distância e alterna movimento nos eixos X/Y por rodada;
  competição simultânea, 10 segundos/rodada, 3 vidas, níveis de 5 rodadas,
  dificuldade progressiva, até 6 jogadores (proposta inicial).
- Corrida de Cavalos: corridas com características de cavalos e apostas usando
  APENAS moedas fictícias, sem conversão ou valor real.
- Outros jogos de cartas: poker, truco etc.
- Confraria Hero: jogo rítmico para bardos, a partir de um link de YouTube de
  música de até 5 minutos; notas sincronizadas. A viabilidade técnica e
  conformidade com limitações de reprodução e direitos do YouTube devem ser
  avaliadas futuramente. Não prometer extração direta do áudio do YouTube.

Princípios:
- Sem cadastro obrigatório.
- Experiência cooperativa/social e multiplayer ao vivo.
- Arquitetura modular e fácil de expandir com novos jogos.
- MVP visualmente polido, mas engenharia pragmática.
- Projeto executável inicialmente em LAN e preparado para deploy futuro.
- Repositório privado no GitHub.


## Decisões confirmadas (etapas 1 a 12)

### ETAPA 1 — ACESSO E EXPERIÊNCIA
1. Entrada por código da sala OU link compartilhável; sem login.
2. Qualquer pessoa pode criar uma sala. Esta decisão SUBSTITUI a ideia anterior
   de que só o mestre criaria salas.
3. Quem criou a sala vira anfitrião e controla o início da partida.
4. Suporte a desktop e celular. No celular, interface pensada para paisagem;
   se a área útil não permitir jogar, exibir orientação para girar o aparelho.
5. Reconexão preserva sessão/estado anterior. Para retornar como jogador, o
   anfitrião aprova; o retorno efetivo ocorre na próxima mão/partida compatível,
   sem interromper o turno atual.

### ETAPA 2 — SALAS E PARTICIPANTES
1. A sala é criada antes da escolha do jogo e pode receber vários jogos em
   sequência, sem trocar de código nem desconectar participantes.
2. Criação de salas livre, sem login, para qualquer visitante.
3. Novo usuário entra como espectador; o anfitrião aprova sua participação.
4. Até 20 pessoas conectadas por sala, incluindo jogadores e espectadores;
   cada jogo fixa seu próprio máximo de participantes ativos.

### ETAPA 3 — GOVERNANÇA E PERSISTÊNCIA
1. Somente o anfitrião escolhe ou troca o jogo da sala.
2. Ao entrar como espectador, o sistema cria automaticamente uma solicitação
   de participação para o anfitrião.
3. Caso o anfitrião desconecte, a liderança é transferida automaticamente
   após um período (definido como 60 s na etapa 8).
4. Salas e partidas vivem somente em memória do processo servidor no MVP.
   Reiniciar o servidor encerra as salas e perde o estado dos jogos. NÃO criar
   persistência durável de partidas no MVP por padrão.

### ETAPA 4 — UNO-LIKE
1. De 2 a 10 participantes ativos por partida.
2. Regras configuráveis pelo anfitrião.
3. Empilhamento/acúmulo de +2 e +4 configurável.
4. Botão de anúncio de última carta ("UNO") e penalidade configuráveis;
   preferir apresentação própria, evitando identidade de marca copiada.
5. Modo de partida única e modo campeonato por pontuação, escolhidos pelo
   anfitrião.

### ETAPA 5 — 21
1. Duas modalidades: Blackjack contra a banca/dealer e competição entre
   jogadores pela proximidade de 21.
2. Capacidade selecionada: 1 a 10 jogadores, de acordo com a modalidade; no
   modo competitivo é necessário haver participantes suficientes para competir.
3. Modo de pontuação OU moedas exclusivamente fictícias, selecionável pelo
   anfitrião. Sem compra, saque, dinheiro real ou conversão monetária.
4. Ações configuráveis (pedir, parar, dobrar, dividir pares e outras quando
   formalmente especificadas).
5. Modos de encerramento configuráveis: número de rodadas, eliminação ou
   encerramento manual pelo anfitrião.
6. Dealer automático OU controlado manualmente pelo anfitrião.

### ETAPA 6 — UI / UX
1. Identidade visual medieval/RPG.
2. Página inicial com catálogo de jogos e ações de criar/entrar em sala.
3. Lobby como sala/taverna ILUSTRADA e interativa por cliques/toques; NÃO é
   um mundo 2D de movimentação livre e NÃO é uma sala 3D.
4. Painel completo para anfitrião: configurar regras, gerenciar participantes,
   expulsar, reiniciar e trocar jogos.
5. Sem chat integrado no MVP; usuários podem conversar externamente.
6. Identificação humana por apelido apenas (sem avatar personalizado).

### ETAPA 7 — AMBIENTE E ENGENHARIA
1. Desenvolvimento primário no computador pessoal.
2. Execução por Node.js e npm, comandos simples.
3. Funcionamento em LAN no MVP, com preparação para produção/deploy futuro.
4. Testes completos: unitários, integração e E2E.
5. Planejar arquitetura para evolução a 1.000 usuários simultâneos. Isso NÃO
   implica testá-los ou suportá-los desde o primeiro MVP.
6. Repositório GitHub privado.

### ETAPA 8 — LOBBY, SESSÃO E AUSÊNCIAS
1. Lobby medieval ilustrado interativo.
2. Identidade temporária guardada no navegador; sem login.
3. Segurança básica: expulsão, bloqueio da sessão expulsa e validação de
   jogadas no servidor. Sem promessa de banimento definitivo de pessoa.
4. Jogador desconectado é marcado como ausente após 30 segundos.
5. Anfitrião desconectado perde liderança após 60 segundos.
6. MVP POLIDO: interface acabada, transições, efeitos e áudio, testes completos,
   multiplayer, responsividade e reconexões.

### ETAPA 9 — ESPECTADORES E EXTENSIBILIDADE
1. Participante aprovado durante uma partida só entra na próxima mão ou
   partida compatível com as regras do jogo.
2. Espectadores acessam informações públicas, NUNCA mãos privadas. O servidor
   deve filtrar os dados, não apenas esconder no frontend.
3. Se jogo estiver lotado, os demais seguem espectadores; sem fila automática.
4. Após 60 s de ausência do anfitrião, assumir coanfitrião designado; sem
   coanfitrião, assumir participante ativo mais antigo elegível.
5. Troca de jogo em partida ativa exige confirmação e encerra partida atual.
6. Novos jogos entram por modelo modular reutilizável interno.
7. Configurações: presets + painel de ajustes avançados.

### ETAPA 10 — CRITÉRIOS PRELIMINARES
1. Salas, jogadores, multiplayer, dois jogos completos, segurança, reconexões,
   desktop/celular, LAN e testes são requisitos de aprovação do MVP.
2. Validar simultaneidade e situações excepcionais, não só o caminho feliz.

### ETAPA 11 — TURNOS, SESSÕES E NPCS
1. Só uma conexão ativa por identidade; uma nova aba assume a sessão antiga.
2. Temporizador por turno configurável. Anfitrião pode intervir e forçar pular
   turno, ou DESATIVAR participante. A regra final da etapa 12 especifica que
   desativar REMOVE o jogador da partida, não simplesmente deixa suas cartas
   imóveis e pula turnos.
3. Anfitrião pode jogar na própria mesa e interpretar/controlar NPCs.
4. Requisito original de música/efeitos separados substituído em 21/11/2026: somente efeitos com mute/volume; remover música.
5. Exibir automaticamente endereço LAN e link/código compartilhável da sala.

### ETAPA 12 — CONTROLE DE NPCS E PREFERÊNCIAS
1. Anfitrião pode controlar manualmente múltiplos NPCs, respeitando vagas.
2. Não implementar NPCs automáticos/inteligência artificial no MVP.
3. Cada NPC ocupa vaga no limite de participantes ativos do jogo.
4. Anfitrião só vê cartas próprias e dos NPCs que controla; não vê cartas
   privadas de jogadores humanos adversários.
5. Jogador desativado pelo anfitrião sai da partida, podendo permanecer como
   espectador. Reingresso deve seguir aprovação e entrada na próxima mão ou
   partida compatível. Necessário especificar resolução da mão corrente.
6. Preferências de configuração são salvas também no navegador do anfitrião
   para reaproveitamento em outras salas. Isso NÃO muda a decisão de que
   salas/partidas não persistem após reinício do servidor.


## Requisitos funcionais

- **RF-01:** Qualquer visitante informa um apelido e cria sala sem conta.
- **RF-02:** Cada sala gera código suficientemente imprevisível e link de convite.
- **RF-03:** Entrar por código ou link e aparecer no lobby como espectador.
- **RF-04:** Notificar automaticamente o anfitrião da solicitação de participação.
- **RF-05:** Anfitrião aprova ou rejeita participação; participar somente no ponto
       compatível e se houver vaga no jogo selecionado.
- **RF-06:** Máximo 20 conexões/pessoas por sala; cada jogo define limites próprios.
- **RF-07:** Manter sala e participantes enquanto troca de jogo.
- **RF-08:** Só anfitrião escolhe o jogo, configura e inicia uma partida.
- **RF-09:** Antes de trocar de jogo ativo, confirmar que partida será encerrada.
- **RF-10:** Gestão de coanfitrião, expulsão e desativação do participante.
- **RF-11:** Após 60 s offline, transferir anfitrião ao coanfitrião elegível;
       na falta, ao participante ativo mais antigo elegível.
- **RF-12:** Ausência de jogador após 30 s; regras de turno e substituição sem
       interromper permanentemente a partida.
- **RF-13:** Sem login; sessão temporária guardada no navegador, uma aba ativa por
       identidade; reconexão com aprovação para retomar como jogador.
- **RF-14:** Espectadores veem apenas estado público e podem aguardar vagas.
- **RF-15:** Jogadores ativos veem seus próprios dados privados; NPCs compartilham
       dados privados somente com seu controlador autorizado.
- **RF-16:** Anfitrião pode representar manualmente múltiplos NPCs e também jogar;
       NPCs consomem vagas reais da mesa.
- **RF-17:** Configurações com presets e opções avançadas; salvar preferências no
       navegador do anfitrião para uso posterior.
- **RF-18:** Temporizador configurável e pulo administrativo do turno; desativação
       remove o jogador da partida, com retorno mediante regras normais.
- **RF-19:** Catálogo medieval, lobby ilustrado por hotspots, mesa de jogo, painel
       de administração e feedback visual das ações.
- **RF-20:** Desktop e celular em orientação paisagem; mostrar aviso de rotação
       quando necessário; suporte a mouse e toque.
- **RF-21 (revisado em 21/11/2026):** Somente efeitos sonoros de ações, com mute/volume persistidos. Remover música, MP3 e seus controles.
- **RF-22:** Sem chat interno no MVP.
- **RF-23:** Mostrar endereço IP/URL LAN e código/link de sala para compartilhar.
- **RF-24:** Um jogo modular deve declarar identificação, regras, participantes,
       lógica, dados públicos/privados, turnos, fim da partida e interface.
- **RF-25:** Reinício do servidor encerra salas e partidas em memória (limitação
       aceita e documentada).


## Jogos do MVP (entregas futuras)

4.1 UNO-LIKE
- Marca, arte e nomenclatura próprias; mecânicas inspiradas em jogo de cartas
  de descarte por cores/números/efeitos.
- 2 a 10 participantes ativos (humanos + NPCs).
- Anfitrião escolhe presets e altera opções avançadas.
- Acúmulo de +2/+4 configurável.
- Anúncio de última carta e penalidade configuráveis.
- Modo única partida: vence quem primeiro esvaziar a mão.
- Campeonato: múltiplas mãos, pontuação acumulada e regra de encerramento.
- Requer regras determinísticas para baralho, compra, descarte, direção,
  penalidades, inversão, pular, coringa, desempates e término.
- Servidor gerencia baralho, ordem dos jogadores, mãos ocultas, turnos,
  rejeição de jogadas inválidas e pontuações.
- Espectador não recebe cartas ocultas de ninguém.

4.2 JOGO 21
- 1 a 10 jogadores, com limites efetivos definidos por modalidade.
- Modalidades: Blackjack contra dealer/banca OU competição entre jogadores.
- Dealer automático OU manual, operado pelo anfitrião.
- Modos de pontuação OU moedas de ficção sem valor real.
- Ações configuráveis, incluindo pedir, parar, dobrar e dividir quando
  habilitadas pelas regras completas.
- Encerramento por rodadas, eliminação ou ação manual do anfitrião.
- Anfitrião participa como jogador e pode controlar diversos NPCs manuais.
- As cartas de NPC ficam visíveis somente a seu controlador.
- Motor de cartas e cálculos (ás 1/11, blackjack, estouro, empate, pagamento)
  devem ser determinísticos, testados e autoritativos no servidor.
- Dealer manual NÃO permite ao anfitrião ver segredos de outros jogadores.

ATENÇÃO: regras exatas de apostas fictícias, pagamento, duplas, separação,
encerramento, empates e modo competitivo ainda precisam de confirmação ou
formalização antes da implementação correspondente.


## Requisitos não funcionais e segurança

- **RNF-01:** Aplicação executa no computador pessoal com Node.js/npm e pode ser
        acessada na LAN. Evitar exigir instalação global além do ambiente Node.
- **RNF-02:** Configuração pronta para adaptação a hospedagem futura, com variáveis
        de ambiente, build de produção e documentação.
- **RNF-03:** Alvo de latência perceptível na LAN saudável: até 200 ms para
        transmissão de eventos; medir, não prometer garantia universal.
- **RNF-04:** Interface medieval agradável, legível, com transições e feedback,
        suporte a mouse e touch, desktop e celular em paisagem.
- **RNF-05 (revisado):** Efeitos com volume/mute locais persistidos, sem música; considerar políticas
        de autoplay do navegador.
- **RNF-06:** Segurança básica contra ações indevidas, spam e trapaças triviais.
- **RNF-07:** Nunca publicar mãos privadas de usuários humanos para espectadores,
        adversários ou anfitrião que não as controle.
- **RNF-08:** Identificadores de sessão devem ser opacos e difíceis de adivinhar;
        código de convite não concede poder de anfitrião.
- **RNF-09:** Limitar taxa de criação de sala, entrada, eventos e jogadas conforme
        necessário para proteger o servidor.
- **RNF-10:** Validar tamanho/formatos de apelidos, códigos e payloads; não confiar
        em texto fornecido pelo cliente.
- **RNF-11:** Não prometer banimento definitivo em uma plataforma sem login.
- **RNF-12:** Testes unitários, integração, ponta a ponta e teste manual real.
- **RNF-13:** Logs de erro úteis, sem expor segredos de sessão nem mãos ocultas.
- **RNF-14:** Git privado, .gitignore apropriado; nenhum token/segredo comitado.
- **RNF-15:** Código modular, contratos tipados, documentação incremental.
- **RNF-16:** Arquitetura visando evolução até 1.000 usuários simultâneos, sem
        fazer essa capacidade requisito operacional imediato do MVP.


## Critérios de aceitação do MVP e cenários

- **CA-01:** Criar sala sem login e obter código + link.
- **CA-02:** Entrar na sala com código/link em dispositivos diferentes.
- **CA-03:** Até 20 conectados na mesma sala; rejeitar entrada além do limite.
- **CA-04:** Presença e mudanças de estado visíveis aos clientes em tempo real.
- **CA-05:** Entrada inicialmente espectador com solicitação automática ao host.
- **CA-06:** Aprovação/rejeição administrativas autorizadas e auditáveis em logs.
- **CA-07:** Partida UNO-like válida com 2 a 10 participantes; modos única e
       campeonato; regras de +2/+4 e última carta configuráveis.
- **CA-08:** Partida 21 válida nas duas modalidades com ações/dealer configuráveis,
       pontuação ou moedas fictícias e modos de encerramento acordados.
- **CA-09:** Anfitrião joga e controla NPCs manuais sem acessar cartas dos rivais.
- **CA-10:** Jogadas inválidas/repetidas/fora do turno são rejeitadas no servidor.
- **CA-11:** Espectadores recebem somente dados públicos.
- **CA-12:** Desconexão marca ausência em 30 s, sem deixar o jogo irrecuperável.
- **CA-13:** Reconexão reconhece identidade e anfitrião aprova reintegração; o
       participante volta na próxima mão/partida compatível.
- **CA-14:** Nova aba assume a sessão anterior sem duplicar participante.
- **CA-15:** Anfitrião offline há 60 s cede função ao coanfitrião ou elegível
       mais antigo, quando existir sucessor.
- **CA-16:** Anfitrião pode pular turno, remover e readmitir jogadores.
- **CA-17:** Mudança de jogo com confirmação encerra partida, preservando sala.
- **CA-18:** Celular em paisagem permite jogar; aviso quando espaço insuficiente.
- **CA-19 (revisado em 21/11/2026):** Música ausente; efeitos sonoros podem ser silenciados e ajustados independentemente da partida.
- **CA-20:** Scripts de execução em LAN e build documentados e testados.
- **CA-21:** Testes unitários, integração e E2E críticos passam em CI.
- **CA-22:** Um jogo experimental de exemplo pode usar o Game Core sem recriar
       gerenciador de salas ou camada de comunicação.

CENÁRIOS E2E PRIORITÁRIOS:
A) Três pessoas no 21: mesmas cartas públicas, mãos privadas distintas,
   resultado consistente.
B) Jogador cai durante turno: ausência, resolução prevista e retorno sujeito
   a aprovação, sem duplicar ações.
C) Anfitrião controla dois NPCs e mão própria: identidades, turnos e cartas
   segregados; slots consumidos corretamente.
D) Cliente falsifica carta/turno/role: servidor rejeita sem vazar segredos.
E) Anfitrião cai: coanfitrião assume em 60 s; sem ele, participante elegível
   mais antigo assume; nenhuma eleição improvisada.
F) Anfitrião troca UNO-like por 21: confirmação, encerramento atual, mesmo
   código de sala e participantes preservados.
G) Reconectar em outra aba: sessão anterior perde controle, nova conexão
   recebe estado autorizado sem duplicar cartas/turnos.
H) Em celular vertical de tamanho insuficiente: aviso de girar; em paisagem
   apropriada: navegação completa via toque.


## Decisões pendentes — não inventar regras

- **PD-01** UNO-like: regras precisas para +4, desafios de +4, empilhamento misto,
      compra voluntária, efeitos de inversão em 2 jogadores, penalidade de
      última carta, pontuação do campeonato e desempates.
- **PD-02** 21: definição do modo competitivo, fichas iniciais, limites de apostas
      fictícias, pagamento, seguro ou não, regra de dealer em soft 17,
      dividir/dobrar e desempates.
- **PD-03** Dealer manual: ações exatas que o anfitrião pode executar sem violar
      privacidade dos participantes.
- **PD-04** Lobby: quais objetos/mesas/hotspots interagem, ações específicas e
      estados visuais. É permitido prototipar layout sem mudar regras.
- **PD-05** Saída, expulsão ou desativação durante uma mão: como resolver cartas,
      placar, fichas e qual será a próxima fase de retorno.
- **PD-06** Nenhum sucessor elegível de anfitrião após 60 s: política para sala
      sem anfitrião (suspender, encerrar ou outra) ainda não definida.
- **PD-07** Sala vazia: TTL/limpeza e reuso de código ainda não definidos.
- **PD-08** Sem login: recuperação depois de limpar armazenamento ou trocar de
      dispositivo não foi solicitada. Não prometer essa funcionalidade.
- **PD-09** Capacidade alvo de 1.000 simultâneos: medir desempenho e definir plano
      de escalonamento somente quando houver números e hospedagem escolhida.
- **PD-10** Politica exata de pular turno (incluindo decisões automáticas de cada
      jogo) e de pausa de temporizador durante quedas de rede.

Ao encontrar pendência que bloqueie uma entrega, apresentar opções curtas,
recomendação técnica e solicitar decisão do dono do produto. Não expandir o
MVP com dezenas de recursos extras para cobrir ambiguidades.





Registro de fechamento das pendências para E6: PD-01 foi resolvida pelas respostas aprovadas e DISCARD_RULES.md. PD-05/10 têm resolução para saída/desconexão e prazo/pulo dos dois jogos; expulsão/desativação/sucessão foram aprovadas posteriormente no recorte E7 abaixo. As listas originais de pendências acima preservam a especificação de origem; prevalecem as decisões aprovadas documentadas em cada entrega.

## Decisões aprovadas — E7 e apresentação (21/11/2026)

Estas solicitações posteriores substituem música/MP3 e a apresentação anterior da mesa, sem autorizar a E8 inteira. E7 autorizada. Remover toda música; fornecer efeitos sonoros por ações dos jogos, com controle local. Reorganizar lateral retrátil. Animar distribuição de sete cartas e voos de cartas de cada assento para a pilha no centro da mesa, incluindo adversários; compras/distribuição alheias mostram só verso. Respeitar movimento reduzido.

Políticas aprovadas explicitamente pelo usuário: ausência aos 30 s; sucessão aos 60 s para coanfitrião conectado/aprovado, depois membro aprovado conectado mais antigo; sem candidato manter sala aguardando retorno. Coanfitrião tem prioridade, sem poderes até assumir. Novo anfitrião herda NPCs e suas mãos; antigo perde esse acesso, mantendo só sua mão humana. Nenhum host vê outras mãos humanas.

Desativar/expulsar aplica desistência já aprovada: perda no 21; cartas reservadas para pontuar na Runa. Desativado permanece espectador, com nova aprovação para próxima partida compatível. Expulso tem aquela sessão bloqueada nessa sala até liberação pelo anfitrião. Nova aba conectada assume a sessão anterior sem desistência; queda verdadeira mantém desistência imediata. Transferência manual e troca de jogo ativo pedem confirmação; troca cancela/reembolsa rodada incompleta e preserva sala, código, membros e resultados liquidados. Regras aplicadas são reaproveitadas em novas salas por preferência do navegador do criador; não persistir gold/partidas.

## Revisão prevalecente — E8 (21/11/2026)

Usuário autorizou iniciar a Entrega 8. Na Runa, a troca entre mão do mestre e personagens controlados deve ser automática por turno, com aviso explícito da mão em jogo. Somente o mestre vê o painel com todas as mãos autorizadas próprias/NPCs. Outros humanos continuam privados. Consulta manual de mão não joga por personagem fora da vez e é substituída na próxima vez; não há jogadas automáticas/IA. A perspectiva física da mesa não muda ao alternar controle. Esta revisão substitui a seleção manual estável registrada na E7.

Comentários explícitos do usuário: mover Entrar com código para o topo da página; trocar a marca exibida para Confraria Arcade; acrescentar Gartic, Truco, Tiro ao alvo, Arco e flecha e Queda de braço como Em breve, além dos cinco anúncios existentes. Continuam disponíveis apenas 21 e Última Runa. Música permanece retirada.

E8 inclui polimento, efeitos/resultados, avisos de conexão, acessibilidade/responsividade, revisão de validação/autorização/limites, suíte completa, carga progressiva, build/variáveis/inicialização, CI e documentação. Nenhuma regra de negócio de cartas foi alterada. Tetos operacionais são configuráveis e descritos em SECURITY.md. Não introduzir TTL de sala/limpeza de identidade, IA, login, banco ou deploy sem decisão apropriada. Aceite em aparelhos físicos e execução remota de CI não podem ser presumidos por testes locais.

## Solicitações posteriores enquanto o usuário está ausente

Usuário informou que a troca de mão parece funcionar no PC, mas não conseguiu acesso pelo celular. Pediu botões dentro da cena do jogo, sem barra inferior externa: implementado nos dois jogos, preservando regras. P-16 permanece aberto até teste físico bem-sucedido.

Em seguida solicitou guardar perguntas para depois, planejar melhorias máximas dos dois jogos para sessões de RPG e tentar personalização/cadastro opcional com foto. Foram implementados perfil local e cadastro opcional com identificador/senha, foto, login em outro aparelho no mesmo servidor, edição, saída e exclusão. Apelido sem cadastro permanece disponível. Cadastro usa SQLite dentro do projeto e cookie separado; recupera nome/foto, sem restaurar sala/aprovação/cartas/gold. Arquivo original permanece no navegador; somente miniatura é persistida na conta e compartilhada nas próximas entradas. Recuperação por e-mail, fotos independentes de personagens e eventual vínculo de conta com a identidade de jogo ficam em PENDING_DECISIONS.md. A autorização posterior para cadastro substitui a restrição anterior de não introduzir login/banco sem decisão. NEXT_STEPS.md detalha etapas propostas, requisitos e aceites para evoluir os jogos existentes após fechar a E8. Nenhuma resposta será presumida durante a ausência.

## Ritmo e câmera das mãos — revisão de 21/11/2026

Usuário relatou que a troca rápida impedia ver a carta que estourou no 21 e compreender jogadas da Runa. Autorizou rever as transições e sugeriu câmera entre mãos do mestre. Ambos os jogos passam a concluir visualmente a jogada antes de mudar a mão controlada: espera padrão de 2,2 s, câmera de 850 ms e entrada de 300 ms. Continuar permite adiantar a espera. No 21, nome/tipo do personagem, índice da mão dividida, total e estouro são explícitos; consulta manual é temporária por vez, e a próxima mão elegível volta automaticamente. Assento físico permanece estável nos dois jogos.

Runa desacelera distribuição, compra e descarte; penalidade visual vem depois do descarte. A distribuição inicial termina antes de habilitar jogadas. Durante troca de mão, ações da mão exibida não enviam comandos; os dados são sempre os da projeção privada autorizada atual, sem cache de cartas antigo. Relógio e regras do servidor continuam avançando, incluindo pulo/desistência já aprovados. Preferência por movimento reduzido retira voos/deslocamentos, preservando o tempo de leitura. Nenhum modal novo é necessário.


## Revisão vigente — reformulação das partidas (29/11/2026)

O pedido de aplicar o anexo “Overhaul da experiência de jogo” autoriza reformular composição, movimento, interação e áudio de 21/Última Runa. Preservar motores, configurações, contratos, salas, NPCs, espectadores, sucessão, reconexão e privacidade. Início, lobby e cadastro não fazem parte desta reformulação.

Esta revisão substitui os bloqueios cosméticos descritos em “Ritmo e câmera das mãos”: o ator/mão e os comandos válidos acompanham imediatamente o servidor. A câmera faz uma paralaxe suave da mesa; o resumo privado da última jogada permite ler carta/total/estouro sem atrasar o próximo turno. O resumo usa somente mãos atualmente autorizadas e desaparece ao perder acesso. Não pausar nem estender prazos no servidor.

Mesa de taverna em madeira, tecido e bronze; adversários nas bordas, jogador local abaixo, cartas/monte/descarte centrais, ações junto da mão e administração na lateral. Relógio integrado ao participante ativo. Mãos do mestre/NPCs continuam visíveis somente ao mestre. Runa informa cartas incompatíveis ao toque/teclado e diferencia inversão, bloqueio, mudança de cor, compra e anúncio. 21 diferencia compra, revelação, estouro, blackjack, empate/resultado e gold fictício quando habilitado. Áudio complementar com mute/volume existentes, sem música.

Apresentação usa fila limitada de eventos públicos, deduplicação, cancelamento e recuperação por snapshot, sem replay de histórico perdido. Movimento reduzido, mouse/toque/teclado e telas desktop/paisagem permanecem critérios. Auditoria e aceite detalhados em OVERHAUL.md. Pendências externas da E8 continuam abertas.
