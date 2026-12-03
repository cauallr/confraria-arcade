# Arquitetura — E1 a E6

Monólito modular TypeScript em seis npm workspaces: web, server, shared, game-core, game-21 e game-uno. Motores separados, com sala/sessão/transporte/timer compartilhados. As partidas ficam em memória; somente o cadastro opcional usa SQLite local. Não há serviço de jogo externo ou infraestrutura distribuída.

Preparação E5 separou baralho/pontuação em cards.ts, tipos/erros em types.ts, redução básica em round.ts e projeções em views.ts. A API E4 e GameModule foram preservados; após aprovação das regras, a camada de partida foi adicionada conforme a seção E5 abaixo.

E3 acrescentou catálogo, seleção e taverna; E4 usa essa sala para hospedar rodada autoritativa e substitui a interface por uma mesa em viewport completo durante a partida. A revisão de UX solicitada após E4 substituiu a taverna por lobby simples e redesenhou a mesa em 2.5D. Os fluxos E1/E2/E3 abaixo registram a evolução histórica; prevalecem a revisão atual e o motor E4.

## Componentes

- **Web:** React e Vite; `useFoundation` mantém uma única conexão Socket.IO e registra os listeners de `useRooms` antes de conectar. `useRooms` gerencia snapshots, comandos e sessão. `Catalog` apresenta jogos; `RoomLobby` mantém entrada/avisos e monta `SimpleLobby` por ID de sala. `BlackjackTable` ocupa o viewport durante a rodada. Convite, assentos, cartas e som são componentes separados. Token opaco e apelido ficam no navegador por origem; o login opcional de perfil é separado dessa sessão. UUIDs de diagnóstico/comando não representam identidade de jogador.
- **Server:** fábrica `createArcadeServer` separada do entrypoint; facilita testes com portas efêmeras e encerramento completo. Node HTTP atende saúde/descoberta e, em produção, arquivos compilados via sirv. Socket.IO compartilha o servidor HTTP. `index.ts` trata configuração, bind, logs e sinais de encerramento.
- **Shared:** esquemas Zod estritos e interfaces direcionais dos eventos. Compilado primeiro para uso ESM no Node e no bundler. Tipagem não substitui validação de payloads recebidos pela rede.
- **Rede:** IPv4 não interno deduplicado, identificado no servidor por `os.networkInterfaces`. LAN usa HTTP no MVP local. Lista pode incluir VPN; escolha do adaptador fica explícita no README. O código não altera firewall.

## Revisão atual de lobby e mesa

`SimpleLobby` mostra membros, aprovação e seleção do roster na aba principal; Iniciar partida envia diretamente o comando autoritativo. Uma única aba secundária reúne jogos disponíveis, vagas e explicação das regras. Nova rodada repete os participantes ainda elegíveis; o host volta ao lobby para modificar o grupo. O diálogo de encerramento da sala permanece. Cena, hotspots, prévia e modal de preparação foram removidos do fluxo e seus componentes sem uso foram excluídos.

Sala nasce com `selectedGameId: 'twenty-one'` e `maxPlayers: 10`. `configure-table` aceita inteiro entre 1 e 10, exige host e bloqueia rodada ativa; a alteração usa o protocolo de revisão/snapshot existente. `start-round` aplica também esse limite. O limite de membros da sala permanece 20. Selecionar um jogo indisponível é rejeitado no servidor e desabilitado na UI; descarte continua reservado à E6. Não foi acrescentada a opção de comprar em soft 17: banca para em todo 17 conforme aprovação anterior.

`seatLayout` calcula posições locais nas bordas sem alterar a ordem de turno. `PlayerSeat` contém identidade pública, estado e versos das cartas; `PlayingCard` anima entrada e virada por CSS, sem receber dados privados de adversários. A carta oculta da banca conserva o mesmo slot ao revelar, permitindo transição sem antecipação de dados. Mesa em perspectiva CSS, aro com espessura e iluminação compõem a cena 2.5D, sem engine 3D adicional. `modern-arcade.css` aplica o acabamento atual e desativa movimentos com prefers-reduced-motion. Detalhes continuam recolhíveis. Referências e decisões em DESIGN.md.

## Fluxos e contratos da fundação

| Direção | Contrato | Comportamento |
| --- | --- | --- |
| Servidor → socket recém-conectado | `foundation:ready` | Nome do produto e versão de protocolo 1; emissão individual |
| Cliente → servidor | `foundation:ping` | `{ requestId: UUID }`, sem campos extras; requer callback de acknowledgement |
| Servidor → callback do solicitante | Resposta ping | `{ ok: true, requestId, serverTime: ISO }` ou `{ ok: false, code: INVALID_PAYLOAD }` |
| HTTP GET/HEAD | `/api/health` | Estado do serviço; sem cache |
| HTTP GET/HEAD | `/api/network` | URLs LAN da página; sem cache |

O botão mede RTT no relógio monotônico do cliente, sem depender de sincronização de relógios. Há timeout de 3 segundos e correlação do ID. Respostas atrasadas são descartadas após desconexão/unmount ou novo teste. Status é confirmado pelo `foundation:ready` válido; falhas e tentativas de retorno do transporte são visíveis. Este diagnóstico cobre o transporte; recuperação de participantes e permissões está descrita na seção E7.

## Desenvolvimento e produção

Desenvolvimento: navegador → Vite `:5173` → proxy `/api` e `/socket.io` → Node `:3001`. O proxy encaminha polling e upgrade WebSocket. Cliente usa origem relativa, sem IP fixo nem localhost compilado no bundle.

Produção: navegador → Node `:3001`, que entrega o build React e Socket.IO. A raiz do build é resolvida relativamente ao módulo, sem depender do diretório de execução. Build ausente provoca erro claro. Variáveis inválidas falham antes da escuta; segredos do ambiente não são impressos. Vite usa porta estrita. Scripts de teste isolam dev e produção e não reutilizam servidores desconhecidos.

## Privacidade, expansão e limites

Não existem cartas nem jogos na E2. Sessões e permissões de sala são validadas no backend. Nenhum broadcast global é usado: snapshots são enviados apenas ao canal da sala; tokens somente ao socket proprietário. O pacote shared define DTOs de transporte, sem importar servidor no frontend. Há limite de 16 KiB por mensagem Socket.IO; comandos válidos de sala têm limite de 60 por 10 segundos por sessão. Limites contra spam por IP/conexão e calibração de carga continuam na E8.

**Sala** já é um domínio separado de transporte e sessão. **Partida** (estado/turnos/resultados) e **jogo** (regras/visões/renderizador) serão introduzidos nas fases correspondentes. RoomRepository permite substituir o armazenamento em memória. O servidor é autoritativo para membros/permissões e será também para jogadas e dados privados. O contrato de jogo será refinado na E4; não é implementado nesta entrega.

Não há Redis, Docker, microserviços, serviços externos ou persistência de partida. Cadastro opcional posterior usa SQLite isolado do estado de jogo. Monólito em memória não dá continuidade multi-nó. Meta de 1.000 simultâneos é futura e precisa de medição. Preferências locais futuras não equivalem a persistência do servidor.

## Verificação

Vitest cobre fronteiras de entrada/configuração, URLs inválidas, servidor HTTP real, polling/WebSocket, salas e conexões concorrentes. Playwright cobre dois contextos isolados, desktop/paisagem, convite/código, aprovação/rejeição, saída/encerramento, identidade/abas e fundação. O setup E2E inicia e fecha diretamente as mesmas fábricas HTTP/Socket.IO e a configuração Vite da aplicação; em produção importa os builds. Portas de teste 4173/4101/4102 evitam interferir no servidor de desenvolvimento do usuário em 5173/3001. Teste LAN físico permanece distinto das simulações. CI só poderá ser observado no GitHub depois de remoto privado autorizado.

## Domínio e protocolo de salas — E2

`sessions/MemorySessionStore` emite tokens criptográficos de 32 bytes e IDs UUID. Token desconhecido não é adotado: é substituído por nova identidade. O handshake usa `auth.token`; o vínculo servidor sessão/socket determina o ator. Uma nova conexão com token conhecido assume o vínculo e retira o controle da antiga. IDs de participantes enviados em comandos indicam somente o alvo de uma decisão; nunca o ator.

`rooms/RoomService` executa operações síncronas sobre `RoomRepository`. Como não há await entre validação de vaga/permissão e mutação, entradas simultâneas são serializadas pelo event loop e não ultrapassam o limite. Snapshot público faz projeção explícita dos campos permitidos. Objetos de sessão, tokens e campos internos não são espalhados para DTOs.

| Contrato | Regras |
| --- | --- |
| `session:ready` servidor → proprietário | Token, participantId e snapshot da sala atual ou null |
| `session:replaced` servidor → aba antiga | Perda de controle; desconexão forçada, sem disputa automática de abas |
| `room:command` cliente → servidor | União estrita de create/join/decide/leave/close e requestId UUID; acknowledgement validado |
| create | Apelido de 1–24 caracteres, sem controles; somente sessão fora de sala; criador vira host aprovado |
| join | Código normalizado de 8 caracteres; visitante entra espectador/pedido pending; no máximo 20 membros |
| decide | Somente host da própria sala; alvo conectado com pedido pendente; aprovação ou rejeição |
| leave | Convidado sai e libera vaga; host usa close explícito |
| close | Somente host; exclui sala e vínculo de todos; notifica convidados e remove assinaturas |
| `room:state` servidor → membros da sala | Código, IDs, hostId, revisão, capacidade e membros públicos; sem tokens |
| `room:closed` servidor → membros | Código da sala encerrada; frontend retorna ao início |

Códigos usam 8 símbolos de alfabeto de 32 caracteres com `crypto.randomInt` (40 bits), com detecção de colisões antes da gravação. Link é construído no navegador com origem selecionável, sem transformar o código em credencial administrativa. Apelidos não precisam ser únicos, pois identidade é o ID do servidor.

Cada mutação usa requestId, com memória dos últimos 100 resultados por sessão; repetição idêntica não reaplica ações, reutilização com outro conteúdo é rejeitada. Replay retorna o snapshot atual, evitando ressuscitar salas já encerradas. Revisões monotônicas impedem o cliente de aplicar snapshot antigo da mesma sala. Não há fila offline nem retry automático de comandos: interface exige conexão e confirmação; o transporte não é tratado como entrega garantida. Auditoria de aprovar/rejeitar/encerrar contém somente IDs de sala/ator/alvo, sem token ou texto livre.

Ao desconectar, o membro fica marcado desconectado e permanece registrado. Ao retornar após desconexão, convidado volta como espectador com novo pedido; host mantém titularidade nesta fase. Slots de membros desconectados ficam preservados, sem TTL/limpeza implícita; PD-07 permanece aberta. Não há eleição, transferência após 60 s, ausência de 30 s, jogos ou retomada de mãos. Host desconectado não é confundido com host que encerrou explicitamente a sala. Políticas PD-05/06/07 continuam a ser decididas nas fases pertinentes.

## Taverna e catálogo — E3 (histórico, layout substituído)

`GAME_CATALOG` declara somente metadados das duas mesas aprovadas (21 e descarte), capacidade de até 10 e indicação de preparação. IDs vêm de enum Zod fechado, usado pelo comando estrito `select-game`. Sala guarda `selectedGameId: GameId | null`; o criador inicia com null. `RoomService` exige host, altera a seleção/revisão e audita IDs. Snapshot e acknowledgement já existentes propagam a escolha; não há transporte paralelo ou novo gerenciador de sala. Selecionar novamente o mesmo jogo não altera a revisão. Sala/código/membros permanecem iguais e o limite de sala continua 20.

`TavernScene` usa um SVG local próprio de 1440×840 com perspectiva ilustrativa fixa, sem canvas de movimentação nem renderização 3D. Botões HTML posicionados proporcionalmente representam mesas, quadro, balcão e porta. Arte e controles têm responsabilidades separadas: SVG dá contexto; botões oferecem foco, rótulo e toque com área mínima de 44 px. Não há bitmap/fontes/serviços externos.

Inspecionar mesa é estado de navegação local, distinto de selecionar jogo no servidor. `TablePreview` sempre usa a escolha coletiva atual; a prévia muda se o anfitrião alterar a seleção, preservando o vínculo com a sala. Assentos são apenas capacidade ilustrativa, zero ocupantes em partida. Membros aprovados continuam no lobby e espectadores não se tornam jogadores ativos por abrir a prévia.

UI compartilhada: tokens CSS para cores/tipografia/contornos em `tavern.css`, emblema vetorial reutilizável e `Modal` baseado em dialog nativo. Diálogos dão nome acessível, capturam foco, fecham com Escape e restauram o foco ao acionador mesmo ao desmontar React/StrictMode. Transições curtas respeitam prefers-reduced-motion.

Layout desktop/paisagem usa cena + inspetor; telas estreitas podem rolar verticalmente. Em retrato até 600 px, cena/inspetor são substituídos por aviso para girar, mantendo sessão e controles de convite/saída. Nenhum dado de sala é modificado por rotação ou troca local de painel.

O protótipo de hotspots resolve a liberdade de layout autorizada em PD-04; não fecha regras pendentes de jogos. Futuras configurações, expulsão, NPCs, turnos e áudio não foram introduzidos.

## Motor e lifecycle — E4

`@confrade/game-core` fornece GameModule<State,Action,Config,Public,Private,Result>, identidade de participante e Fisher–Yates com gerador injetável. `@confrade/game-21` implementa esse contrato com funções puras: create/act/getPublicState/getPrivateState/getResult. O servidor usa o objeto de módulo `blackjack`; não existe lógica de regras no React.

A fábrica de baralho do servidor usa 52 cartas e crypto.randomInt. A injeção deckFactory existe somente em AppOptions/RoomService para testes internos e nunca é lida de ambiente ou payload. Os testes E2E também usam baralho determinístico por essa fábrica, tanto com servidor fonte quanto compilado.

StoredRoom separa membros/seleção de `round: BlackjackState | null`. Estado interno guarda deck, dealer e mãos; snapshot de sala projeta apenas PublicRound. Modelo hoje é específico do primeiro jogo, com contrato modular de engine para ampliar a união de jogos na E6 sem copiar o gerenciador de salas/transporte. Não há registry distribuído ou módulos vazios antecipados.

Cada redução cria novo estado e aumenta revisão da rodada. RoomService também aumenta revisão da sala; validações, RNG/criação, ação e atribuição acontecem sem await. Falha durante redução não modifica o estado anterior. Turnos seguem roster congelado na ordem de entrada. Dealer resolve automaticamente depois do último turno; não há relógio, bot ou dealer manual.

| Comando novo | Autorização e validação |
| --- | --- |
| start-round | Host, 21 selecionado, nenhuma rodada ativa, revisão da sala atual, roster de 1–10 IDs únicos de membros aprovados/conectados |
| game-action hit/stand | Sessão/conexão atual, próprio ID, membro aprovado, participante da rodada, fase/turno e revisão/ID exatos da rodada |
| return-lobby | Somente host, sem rodada em andamento; remove estado da rodada e preserva sala/membros/seleção |

Não se aceitam actorId, cartas, pontuação, baralho ou estado do cliente. Cache de requestId já usado em E2 cobre comandos novos; repetição idêntica não compra outra carta e revisão velha é rejeitada. Seleção de jogo durante rodada ativa é bloqueada, preservando o requisito de não substituir a partida silenciosamente. Nova rodada só depois do resultado; novos aprovados entram apenas em roster futuro, sem fila automática.

### Projeção de informação

- `room:state`, `session:ready.room` e acknowledgements carregam somente PublicRound: número/ID/revisão/fase, turno, jogadores com quantidade/status/resultado e cartas permitidas do dealer. Não há deck, cartas de humanos nem totais privados nesses DTOs.
- `game:state` é emitido individualmente, após a publicação de sala, para o socket associado à sessão atual. Contém roomId, PublicRound e `hand: PrivateHand | null` do próprio destinatário, se conectado/aprovado e presente na rodada sem desistência.
- Espectadores e aprovados fora do roster recebem hand null. Host não ganha privilégios de visão adversária. Mãos humanas continuam privadas após o resultado; só o dealer revela sua carta oculta.
- Frontend só associa mão quando roomId/roundId/revisão coincidem com snapshot atual. Desconexão/substituição de aba limpa imediatamente o cache de mão na UI. Tokens continuam exclusivamente no evento de sessão proprietário.

Regras de saída/queda foram aprovadas para E4: durante fase playing, desistência remove a mão do conjunto de concorrentes e pode avançar o turno, sem interromper o restante da rodada. O membro continua no lobby quando apenas offline; retorno de convidado exige aprovação e não desfaz desistência. Troca direta de aba ativa mantém a sessão sem disparar desistência, pois o vínculo é atualizado antes de desconectar o socket antigo. Sucessão de host após 60 s permanece na E7.

### Mesa imersiva e apresentação

App monta exclusivamente a mesa ativa (BlackjackTable ou DiscardTable) em position fixed/inset 0/100dvh. TableDetails compartilha layout organizado de placar, pessoas, condução, regras e som. A lateral começa recolhida, divide espaço em desktop e sobrepõe em telas menores. Tela cheia nativa depende de gesto, monitora fullscreenchange e tem fallback de viewport.

Música, MP3 e encoder foram removidos por solicitação posterior. useSoundEffects mantém um AudioContext local, liberado por interação, com efeitos de duração curta, volume e mute persistidos. soundEvents compara snapshots públicos; não depende de mãos privadas e não repete histórico em reconexão. Dobrar/dividir confirmados também dão feedback local específico. Aba oculta não toca. Não há loop ou trilha.

TableMotion substitui RuneMotion. Usa a geometria real de monte, assentos, mão e descarte com Web Animations. presentationEvents deriva uma fila somente das projeções públicas de Room; nunca inclui faces de compras privadas. Eventos numerados da Runa são deduplicados; lacunas maiores que o histórico restauram o quadro atual sem fabricar ações. No 21, revisões, contagens/status e cartas públicas da banca determinam os efeitos.

## Partida configurável — E5

Game-21 preserva a redução básica E4 e acrescenta match-types, match-engine, settlement e match-views. MatchState congela configuração/roster e mantém placar, gold e vidas entre rodadas; cada MatchRound tem baralho, duas mãos possíveis por participante, banca, fase e revisão. Reduções são puras, clonam o estado e não dependem de Socket.IO/relógio. Moedas são inteiros; entrada par permite prêmio 3:2 exato. Gold inicial vem da configuração individual da sala, sem saldo automático.

Settlement liquida uma única vez, aplica pontos/prêmios/vidas e critérios de encerramento. Comandos repetidos são tratados pelo cache da sessão antes de nova redução. Falta de cartas reverte a ação e cancela/reembolsa a rodada, sem consumir pontuação/vida/quantidade concluída. Encerramento manual preserva resultados anteriores. O fluxo básico sem placar mantém a API E4.

StoredRoom acrescenta settings, npcs, characterGold, match, turnKey e turnDeadline. Comandos estritos configure-game, set-gold, add/remove-npc, end-match, skip-turn e dealer-action requerem host; game-action permite playerId apenas quando o participante pertence ao controlador vinculado à sessão. HumanId de outro usuário não é autoridade. Configuração, saldo inicial e NPCs não mudam durante partida ativa; início/rodadas continuam aplicando limites/revisões. Aprovação não insere mão no roster congelado.

PublicMatch não carrega controllerId ou cartas. PublicRound continua sem mãos/totais humanos; NPCs também têm apenas metadados públicos. GameView.controlledHands é projetado individualmente para a sessão dona das mãos. Host vê sua mão e NPCs autorizados, convidado só sua própria mão, espectador nenhuma. Carta oculta da banca manual permanece oculta até sua vez/revelação autorizada. View retorna cópias sem referências mutáveis para o estado.

RoomService gera prazos pela chave rodada/fase/participante/mão; hit não renova o prazo. O relógio é injetável para testes do domínio. Transport mantém um timeout por sala, agenda pelo tempo restante e verifica chave/prazo ao disparar. Antes de aceitar comando após o prazo, o serviço resolve a expiração; comando com revisão anterior é rejeitado e a alteração é publicada mesmo com acknowledgement de erro. Encerrar sala/servidor cancela timers; tarefas obsoletas não alteram outra rodada. E7 estende este agendador para ausência/sucessão.

Web: GameSettings reúne presets e formulário avançado com aplicação explícita, sem modal extra; GoldEditor salva o saldo ao sair do campo. Personagens ficam numa seção recolhível do lobby. useRooms só aplica mãos quando ID/revisão do round correspondem. BlackjackTable reutiliza mesa 2.5D, mostra duas mãos e seletor de personagem, ações permitidas, banca manual, prazo e placar lateral. O componente permanece montado entre rodadas da mesma sala; cartas/assentos têm chaves por rodada para repetir animações sem perder a lateral. TurnClock usa prazo do servidor; a contagem local é visual, sem autoridade de jogo.

Testes: regras determinísticas e matriz de configurações; controlador/privacidade e gold em sockets reais; relógio injetado para limite/race e um vencimento real de 15 segundos; E2E desktop/paisagem em dev/produção incluindo preset, personalização, divisão/dobro, alternância de NPC, banca manual e encerramento. Sem novo workspace, dependência externa, persistência em disco ou infraestrutura de sala/socket duplicada.

## Entrada e segundo motor — E6

HomeEntry contém a escolha de entrada; Catalog só chama onSelect para jogos disponíveis. EntryModal reúne apelido/criação ou apelido/código/entrada. Link apenas preenche código e abre o modal depois da sessão; não entra automaticamente, mesmo com apelido salvo. Modal aplica foco explícito, restaura acionador e bloqueia fechamento enquanto a solicitação está em confirmação. Em paisagem curta, campos de convite ficam em duas colunas e o botão permanece visível. O create aceita gameId opcional (compatibilidade E2: 21), valida disponibilidade e grava a escolha junto da sala, evitando duas solicitações para criar/selecionar.

GAME_CATALOG contém os dois IDs jogáveis. COMING_SOON_GAMES é somente metadado de apresentação para os cinco anúncios; esses IDs não são aceitos em comandos de jogo/criação. O card UNO foi unificado em Última Runa por aprovação expressa do usuário, com nome/arte próprios.

Game-uno implementa o contrato GameModule usado pela sala: create/act/getPublicState/getPrivateState/getResult. O contrato ganhou um parâmetro opcional de tipo do participante, mantendo GamePlayer como padrão compatível com E4. O módulo reúne deck, types, rules, engine e views; recebe aleatoriedade injetada. Servidor usa crypto.randomInt no embaralhamento inicial e na reciclagem; testes usam fábrica/gerador internos determinísticos. Nenhum payload de rede aceita baralho, seed, cartas completas ou pontos.

DiscardState separa partida/placar e DiscardRound com mãos, compra, descartes, cor, direção, dívida e número de turno. Reduções clonam estado; falha não aplica compra parcial. IDs únicos conservam 108 cartas, inclusive mãos de quem desistiu. Reciclagem preserva topo. Esvaziar mão aplica compra final antes dos pontos; campeonato mantém placar e alterna primeiro da rodada. Cancelamento não conta rodada/pontos.

StoredRoom acrescenta discardSettings/discard, reutilizando os mesmos membros, NPCs, sessões, receipts, revisão e transporte. start-round direciona ao jogo selecionado; configure-discard e discard-action são validados pela união estrita existente. End-match, skip-turn, saída, reconexão, retorno ao lobby e aprovação usam os mesmos comandos/fábricas. Configuração/roster congelados; não há segundo serviço de salas nem segundo servidor Socket.IO. Estados 21/Runa são mutuamente exclusivos nos fluxos autorizados. Troca após conclusão conserva sala/membros e o gold final do 21; E7 acrescenta troca ativa confirmada com cancelamento/reembolso.

PublicDiscardMatch expõe somente topo, cor, sentido, contagens, dívida, nomes e placar, sem drawPile ou mãos. GameView.discard.hands é projetado por controlador: próprio humano/NPCs autorizados. Espectadores recebem lista vazia, mesmo no fim. useRooms rejeita visões antigas e só entrega cartas se ID/revisão correspondem ao snapshot público. Curinga abre seleção de cor vinculada ao ID/turno: prazo vencido não reaproveita seletor antigo.

O temporizador compartilhado usa chave discard:roundId:turn. Compra/anúncio não renovam; Salto/Retorno que devolve a vez incrementa turn e gera prazo novo. Antes de processar ação após prazo, RoomService resolve compra/passe e rejeita revisão antiga. Tarefa obsoleta não altera rodada nova; fechar sala/servidor cancela os mesmos timers existentes. Ausência/sucessão é aplicada pelo serviço compartilhado na E7.

DiscardTable usa o mesmo viewport, superfície 2.5D, TableSeat, Modal, InvitePanel, MemberList, áudio e relógio visual. Cartas próprias são botões com cor/símbolo/nome, opções legais projetadas pelo servidor e rolagem interna para mãos grandes. Placar e administração permanecem na lateral retrátil. Animações respeitam movimento reduzido. TableSeat também é usado pelo wrapper do Blackjack; chaves de grupos visuais por rodada têm prefixos distintos, evitando identidades duplicadas.

O novo workspace é privado e local, sem bibliotecas externas novas. Instalação offline do workspace/lockfile foi verificada. Dev/build/check e CI usam game-uno junto de shared/core/21, sem mudar portas nem encerrar o servidor do usuário para os testes isolados.

## Resiliência e administração — E7

Member inclui disconnectedAt e absent. Room inclui cohostId; StoredRoom guarda bloqueios de sessão privados. Um único timer por sala escolhe o menor prazo entre turno, ausência aos 30 s e sucessão aos 60 s. Deadline inclui chave de condição e prazos antigos não se aplicam após retorno/takeover. Mesmo no limite temporal, execute resolve vencimentos antes de autorizar comandos; restore também resolve sucessão vencida. Relógio é injetável para verificação determinística, sem endpoints de teste.

Identidade segue MemorySessionStore: a nova conexão substitui socketId antes de desconectar a velha. Portanto, o disconnect antigo não desiste a mão nem marca ausência. Queda verdadeira desiste imediatamente, conforme regras aprovadas; 30 s altera presença, não concede tolerância de jogada. Humanos reentram como espectadores pendentes. Motores não ressuscitam withdrawn: 21 básico pode admitir em nova mão selecionada; partidas 21 avançadas e Runa têm roster congelado e exigem nova partida.

Sucessão escolhe coanfitrião conectado/aprovado ou primeiro membro elegível na ordem de entrada. Sem candidato não encerra sala. Transferência manual usa revisão de sala. Ambas atualizam controllers dos NPCs da sala e das partidas atomicamente; não alteram controladores humanos. game:state inclui roomRevision, e o cliente só mostra dados privados compatíveis com a revisão pública atual. A lista privada de bloqueados é enviada somente ao host e limpa imediatamente ao perder o papel.

Expulsão retira membro, desiste no motor, anula vínculo de sala e registra bloqueio por ID de sessão. publish retira sockets sem vínculo do canal antes de qualquer próximo snapshot; room:removed limpa estado privado no cliente. Liberar exclui o bloqueio, sem recolocar/aprovar. Todos os comandos administrativos validam host no servidor; cohost não recebe esse poder antes de assumir. Desativar e desistir mantêm espectador/pedido, sem restaurar mão.

switch-game exige confirmEnd literal, revisão e host. Finaliza motores ativos com suas rotinas de cancelamento/reembolso, preserva gold liquidado, limpa partida/relógio e seleciona jogo sem mudar sala/membros/NPCs. Preferências locais versionadas usam Zod; somente comandos de configuração aceitos guardam settings/discardSettings/maxPlayers. create recebe preferências opcionais validadas e copia sem sequência parcial de configuração. Gold e NPCs não são persistidos no navegador.

## Fechamento do MVP — E8

Runa separa actorId (mão selecionada) de perspectiveId (assento físico). Seleção é derivada de turno/roster, com consulta manual vinculada a roundId/turn; recomeça na próxima vez e não retém uma mão withdrawn. RuneMasterHands usa somente as mãos privadas já autorizadas pelo servidor e só monta para host atual. Não amplia o DTO privado nem revela outras mãos humanas. O avatar local continua representando a perspectiva, e somente o assento cujo playerId tem a vez fica ativo.

Perímetro security.ts: WindowLimiter com chaves limitadas em memória; middleware conta eventos antes de validar payload, incluindo sem ack. Limites por socket/IP e criação coexistem com rate limit de domínio, capacidade de salas/sessões e takeover de identidade ativa no teto de conexões. registerRooms publica pelos IDs do canal da própria sala, reduzindo varredura global. Origem é verificada no handshake; entrypoint monta allowlist exata a partir de interfaces/porta e ALLOWED_ORIGINS. Não confia em X-Forwarded-For.

useFoundation expõe aviso persistente de queda/reconexão e aviso temporário de retorno, além de tentativa manual para recusa por capacidade. Os listeners continuam registrados antes de conectar. O frontend nunca mantém cartas privadas durante queda e não reaplica histórico sonoro ao voltar. Cabeçalhos CSP de produção são aplicados no servidor HTTP; Web Audio local dispensa assets de mídia.

Backend usa erasableSyntaxOnly para manter o mesmo código válido no TypeScript nativo Node 24 e no build. smoke-production executa o entrypoint real em processo/porta próprios e confere HTTP, bundle, CSP, origem, Socket.IO e rodada. Benchmark de carga também usa processo próprio, sem alterar o servidor do usuário; relatório e limites em LOAD_TEST_RESULTS.md. Pipeline CI tem matriz Linux/Windows, actions fixadas e privilégios de leitura; execução remota não foi comprovada sem remoto autorizado.

Marca pública é Confraria Arcade; nomes de pastas/workspaces/chaves locais mantêm confrade para compatibilidade. Dez anúncios são apenas metadados de descoberta; gameIdSchema continua aceitando somente twenty-one/discard.

## Extensão autorizada — perfil local e ações na cena

PlayerProfile é independente de sessão/papéis/cartas. localProfile valida dados locais com Zod; portrait recorta/reencoda a foto no canvas. useRooms inclui avatarData somente em create/join. Member publica apenas avatarId (hash SHA-256), nunca base64. AvatarStore deduplica JPEGs limitados a 96×96/12.000 caracteres e 2.048 imagens; ao atingir o teto uma nova foto usa iniciais, sem impedir a entrada. GET/HEAD /api/avatars/[hash].jpg entrega bytes em memória com Content-Type, nosniff e cache privado; demais IDs retornam 404. Este transporte de sala não aceita URL externa, SVG ou arquivo original. Conta/senha são tratadas separadamente pelo módulo accounts. O endereço da miniatura é público; não serve como autenticação. Reiniciar limpa salas e imagens.

tavern-scene.css compõe somente as partidas: linhas de mesa, mão e ações pertencem ao mesmo game-playfield. A superfície usa materiais CSS/SVG próprios e a câmera faz paralaxe sem deslocar os assentos/HUD. A área principal usa overflow:clip para impedir que foco/toque provoquem rolagem oculta da mesa; mãos longas e painéis mantêm seus próprios scrolls. Os antigos scene-actions.css/hand-camera.css deixam de ser importados.

Accounts é um módulo HTTP separado com contratos Zod, SQLite local e scrypt assíncrono. Cookie e tabela de sessões de conta são independentes de SessionStore/Socket.IO. O entrypoint fixa .data/accounts.sqlite dentro do projeto; fábrica isolada usa :memory:. Login lê o perfil e o cliente guarda a cópia cosmética, que será enviada em create/join. Não recupera mão ou papel. Detalhes de limites e backup em ACCOUNTS.md.

## Apresentação vigente de partidas — 29/11/2026

handPresentation é uma máquina pura de identidades, escopo e fases cosméticas. A mão selecionada muda imediatamente para o ator autoritativo, sem autorização por timer visual. useHandPresentation limpa identidades revogadas/fora do escopo e mantém somente o identificador da mão anterior por cerca de três segundos para HandRecap. As cartas desse resumo são lidas da projeção privada atual; nunca há cache de cartas. Mudança de anfitrião, rodada, conexão ou sessão substituída remove dados não autorizados. HandCamera anima a superfície em paralaxe; assentos e ações não acompanham esse deslocamento. useCardLayout reorganiza as cartas da mesma mão com FLIP; guarda somente coordenadas/IDs.

TableMotion possui fila pública limitada a 24 itens, IDs deduplicados e controle de geração. Cada voo termina pela promise Animation.finished, e efeitos seguintes começam após sua conclusão. Atualizações rápidas abreviam a coreografia inicial, limitam a fila e aceleram o excedente; comandos/snapshots nunca aguardam essa fila. Uma troca de turno tem feedback imediato, separado da fila decorativa. Nova rodada, desconexão, desmontagem, movimento reduzido ou aba oculta cancelam animações pendentes. Reconexão em revisão avançada não reproduz histórico. Efeitos de compra alheia usam sempre versos; somente cartas já públicas de descarte/banca podem aparecer de frente.

O áudio existente é reutilizado por TableMotion no início/aterrissagem dos efeitos. Cancelamento, empate, parada/passe, compra, cores e gold têm sinais próprios. Dobrar/dividir continuam usando confirmação do comando existente. Mute e volume permanecem locais, persistidos, sem música ou arquivos de terceiros. AnimatedValue apresenta o valor autoritativo imediatamente e anima apenas sua variação; trocar de personagem não conta como pontuação perdida.

Nenhuma modificação nos motores, contratos ou no backend nesta reformulação. Prazo e decisões continuam no servidor. Testes unitários verificam projeções/ordem/deduplicação, enquanto Playwright cobre geometria, voos, efeitos, controle, privacidade e regressões em desenvolvimento/produção.
