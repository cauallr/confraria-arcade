# CONFRARIA ARCADE

Plataforma de minijogos multiplayer, com entrada por apelido e cadastro opcional, com universo medieval. **21 e Última Runa disponíveis:** salas compartilhadas, configurações no lobby, personagens manuais do anfitrião, mãos privadas e mesa 2.5D em viewport completo, com lateral retrátil, distribuição animada e efeitos sonoros. O 21 permite jogar livre, por pontos ou com gold informado por personagem. Última Runa é nosso descarte autoral inspirado em UNO, com partida única/campeonato.

**Bingo** tem um salão 2.5D para 1 a 10 jogadores, sorteio sincronizado e disputas de quina e cartela cheia. Em Jogo e regras, o anfitrião escolhe os prêmios da rodada, as cartelas por participante, a visibilidade, os avisos de marcação e o ritmo do sorteio. A marcação é manual para jogadores. O anfitrião pode habilitar a marcação automática por NPC e continua fazendo os pedidos de Bingo por ele.

**Poker** tem uma mesa em tela cheia com Dante, o crupiê. Em **Jogo e regras**, selecione Texas Hold’em sem limite entre 2 a 10 participantes ou Casino Hold’em contra a banca para 1 a 10. Cada assento começa com 200 PO virtuais. O anfitrião pode ajustar os blinds ou a entrada, o tempo, o limite de mãos e o saldo individual em **Detalhes**, inclusive para quem vai entrar na próxima mão. Use **Jogadores** para selecionar participantes e adicionar personagens manuais. A mesa mostra as ações válidas de cada turno, e o botão **Regras** explica os pagamentos e a ordem das mãos.

**Aposta de cavalo** reúne até 10 apostadores. Escolha entre cinco cavalos em **Apostar**, confirme um bilhete em PO da sala e veja a corrida do camarote. **Histórico**, à esquerda, mostra a ordem de chegada das corridas anteriores. A largada é automática ou antecipada pelo anfitrião. O resultado e o saldo são sincronizados para todos, e cancelar a corrida devolve as apostas.

**Queda de braço** funciona com uma pessoa contra Brasa, o Ferreiro, ou em eliminatórias de até dez participantes. Cada duelista recebe um sorteio diferente de desafios de precisão, alvos surpresa, trajetórias de arraste, sequência numérica e toques rápidos. A arena ocupa toda a tela e as notas aparecem em primeiro plano. Os vencedores avançam na chave e os espectadores podem ver os dois campos.

**Corrida multiplayer** fica em Aposta de cavalo → Jogo e regras → Modalidade. De 2 a 10 pessoas usam espaço ou o botão Galopar por 15 segundos. O servidor limita a cadência a dez passadas por segundo e aceita os últimos pacotes por mais 600 ms. Quem acumular mais passadas vence. Sem apostas.

**Truco Paulista** permite duelo ou duplas em assentos alternados. Vence quem chega a 12. A manilha é a carta seguinte à vira. Os aumentos valem 3, 6, 9 e 12. Na mão de onze, a dupla pode consultar as cartas do parceiro e aceitar por 3 ou correr por 1. Em 11 a 11 as cartas ficam ocultas.

**Sinuca** usa bola 8 para duas pessoas. A primeira bola comum encaçapada em tacada legal define lisas e listradas, inclusive na saída. Acerte primeiro uma bola do seu grupo e encaçape ou faça alguma bola tocar a tabela depois do contato. Falta dá branca na mão ao adversário. Se encaçapar uma bola do seu grupo sem falta, continue. Após limpar o grupo, encaçape a 8 em qualquer caçapa para vencer. A 8 antes da hora ou com falta perde a partida, inclusive na saída.

As três modalidades usam jogadores humanos aprovados, sem NPCs. Em Truco e Sinuca, uma desconexão de 30 segundos encerra a disputa por desistência.

Ludo, Quebra-cabeça, Gartic, Tiro ao alvo e Arco e flecha aparecem como Em breve.

## Cartas e resultados do 21

Em **Jogo e regras**, escolha cartas escondidas, **somente as duas primeiras de cada mão** ou todas abertas. Você sempre vê sua mão completa; as compras ocultas e seu total não são enviados aos demais. Em **Revelar cartas ao final**, escolha não revelar, revelar a cada rodada ou só ao encerrar a partida (mãos da última rodada). O resumo **Cartas e resultados** mostra as mãos e resultados, pode ser fechado e reaberto, e também aparece para espectadores. Regras são definidas antes de iniciar.

## Hospedar para jogar pela internet

Revisão de 07/12/2026: no lobby do 21, escolha **Entre jogadores · sem banca** ou **Contra a banca**. Em **Jogo e regras**, o anfitrião escolhe **Mais perto de 21** ou **Somente quem fizer 21**, além de **cartas escondidas/abertas**. No competitivo, uma ação passa a vez ao próximo participante; todos concluem antes do resultado. Cartas abertas são públicas também para espectadores, sem conceder controle de outras mãos. Contra a banca também alterna uma ação por jogador e uma ação da banca por volta: com uma pessoa, você → banca → você. A banca para em 17 ou quando estoura.

Na Última Runa, assentos seguem a ordem circular, a vez ganha brilho/ênfase e **Última carta!** mostra um letreiro com o nome. O coringa descartado recebe a cor escolhida. +4 pode ser jogado na própria vez mesmo com cartas da cor atual, respeitando o acúmulo configurado. Detalhes em `docs/BLACKJACK_RULES.md` e `docs/DISCARD_RULES.md`.

Jogue em **[confraria-arcade.onrender.com](https://confraria-arcade.onrender.com/)**, publicado em 03/12/2026 em um único Web Service **Free no Render**, com React e Socket.IO na mesma origem HTTPS. Siga [docs/RENDER.md](docs/RENDER.md). Não precisa abrir portas, configurar túnel ou deixar seu PC ligado. O Blueprint usa cadastros e partidas temporários: reiniciar o serviço apaga esses dados. Evidências de implantação, CI e pendências em docs/PROGRESS.md.

`npm run prepare:render` gera uma cópia apenas do código para envio; exclui bancos, `.env`, chaves, caches e relatórios. `npm run smoke:render` testa localmente a configuração pública sem publicar o computador.

## Instalar e executar

Requisitos: Node.js **24 LTS ou superior**, npm 10 ou superior e dispositivos na mesma rede para o teste LAN. O backend usa suporte nativo a TypeScript do Node 24. Execute todos os comandos a partir desta pasta `confrade-arcade`.

```sh
npm ci
npm run dev
```

Abra `http://localhost:5173`. O frontend escuta em `0.0.0.0:5173`; HTTP/Socket.IO em `0.0.0.0:3001`. O Vite encaminha `/api` e `/socket.io` ao Node. O cliente sempre usa sua própria origem, inclusive no celular. Confirme **Conectado** e clique em **Testar conexão** para receber a latência real de ida e volta.

O diagnóstico fica recolhido em **Conexão e acesso pela rede**, para não ocupar a tela do jogo. Quando atualizar esta versão num checkout já instalado, execute `npm ci` com o servidor parado e inicie novamente `npm run dev`, para aplicar os contratos e limites da E8. Durante o desenvolvimento, scripts compilam/acompanham shared, game-core, game-21 e game-uno antes do servidor. Não são necessárias dependências globais.

## Jogar agora — caminho principal

1. Escolha **21** ou **Última Runa** no catálogo. O pop-up pede seu apelido; use **Criar sala**. O jogo escolhido já fica selecionado. A página inicial não contém formulário de apelido. No celular, use `http://192.168.1.3:5173`, enquanto esse ainda for o IP do servidor.
2. Use **Convidar** e compartilhe o código/link. Abrir convite mostra um pop-up de apelido antes de entrar; mesmo nome salvo não entra automaticamente. Para entrada manual, **Entrar com código**, no topo da página antes da apresentação/catálogo, abre o pop-up com os dois campos. Convidados entram como espectadores; o host usa **Aprovar**.
3. O anfitrião configura o jogo em **Jogo e regras**, marca quem joga na lista e usa **Iniciar partida**, sem confirmação adicional. Pode jogar ou apenas controlar personagens. 21 permite 1–10; Última Runa exige 2–10, contando personagens manuais.
4. A mesa abre automaticamente para todos, ocupando a página inteira. No 21, use **Pedir carta** ou **Parar**. Na Última Runa, clique numa carta destacada ou use **Comprar carta**. Não é necessário abrir uma prévia para iniciar.
5. **Detalhes** abre a barra lateral com placar, participantes, administração, regras e efeitos sonoros; **Recolher detalhes** devolve todo o espaço à mesa. Os controles de jogada ficam dentro da cena, próximos à sua mão, sem uma barra de rodapé separada do jogo.
6. **Tela cheia** também oculta as barras do navegador quando a API estiver disponível. A mesa já preenche o viewport mesmo se o navegador negar essa opção. Escape ou **Sair da tela cheia** sai do modo nativo.
7. Ao terminar uma rodada ou partida, a próxima começa após sete segundos se houver participantes elegíveis. O anfitrião pode pausar a mesa ou a contagem. O placar é preservado entre rodadas do mesmo campeonato. **Voltar ao lobby** mantém código e membros para alterar jogo, regras e participantes.

No 21, o preset **Livre, sem apostas** preserva o jogo básico. A banca para em todo 17; blackjack inicial tem precedência sobre 21 de mais cartas. Desconectar/sair durante rodada é desistência. A sucessão e a administração seguem a política da E7 descrita abaixo. Regras completas em `docs/BLACKJACK_RULES.md`.

## Última Runa — Entrega 6

Jogo autoral de descarte inspirado em UNO, com identidade e arte próprias. Sete cartas por pessoa; combine cor, número ou símbolo. Cartas destacadas são as jogadas permitidas pelo servidor. Coringas abrem escolha de cor; +4 também pode ser usado com cartas da cor atual na mão.

Em **Jogo e regras**, escolha **Partida única**, **Campeonato por pontos** ou o preset de acúmulo. Ajustes permitem acúmulo desligado/mesmo tipo/misto, compra voluntária, exigência de anúncio, penalidade, temporizador e fim de campeonato por rodadas/meta. Use **Aplicar regras da Última Runa**. Sem gold ou apostas neste jogo.

Na vez, jogue uma carta ou compre. Depois da compra, qualquer carta válida da mão pode ser jogada, inclusive uma que já estava com você; **Passar** também fica disponível. Comprar uma carta sem encaixe não passa a vez se houver outra carta válida na mão. Sem nenhuma jogada válida após a compra, passa automaticamente. Só é permitida uma compra normal por turno. **Última carta!** deve ser usado com duas cartas antes de jogar a penúltima, quando a exigência estiver habilitada. Esquecer recebe a penalidade configurada. Salto pula o próximo; Retorno inverte o sentido e, com duas pessoas, também pula o adversário.

NPCs são os mesmos personagens manuais criados no lobby. **Controlar mão** permite consultar sua mão e as dos seus personagens. Na Runa, a seleção muda automaticamente quando a vez passa ao mestre ou a um personagem que ele controla. **Detalhes** mostra placar, participantes, convite, som e intervenção **Forçar comprar e passar**, além de encerramento manual. Humanos adversários e espectadores nunca recebem mãos alheias, inclusive no resultado.

Esvaziar a mão vence a rodada. No campeonato, soma os valores restantes dos rivais, inclusive compras finais de +2/+4, e mantém pontuação na rodada seguinte. A mão começa alternando o primeiro participante. Após fim, volte ao lobby e selecione outro jogo sem recriar sala. Em Detalhes, Trocar jogo e voltar ao lobby pede confirmação e encerra/cancela a partida corrente, conservando a sala. Regras completas em `docs/DISCARD_RULES.md`.

## Configurar o 21 — Entrega 5

No lobby, abra **Jogo e regras** e escolha um preset. **Livre, sem apostas** não exige gold; **Por pontos** também não aposta; **Gold dos personagens** usa o saldo informado para cada personagem; **Competitivo por pontos** compara jogadores, sem banca. Use **Aplicar regras** para sincronizar a escolha.

Em **Jogo e regras**, o anfitrião escolhe quantas rodadas jogar ou define uma meta de pontos. A meta vale no modo por pontos e é conferida ao concluir cada rodada. Em **Personalizar regras**, é possível ajustar modalidade, pontos por vitória, blackjack e empate, vidas, tempo por mão, banca manual ou automática, dobrar e dividir. As opções têm explicações curtas. Configurações são congeladas ao iniciar; convidados apenas consultam.

Para interpretar personagens, abra **Personagens do anfitrião** na aba **Jogadores**, informe o nome e use **Adicionar personagem**. Cada personagem ocupa uma vaga real e é controlado manualmente, sem IA. Marque quem joga, somando humanos e personagens, até o limite da mesa. Anfitrião pode jogar sua própria mão ou apenas controlar personagens.

Se escolher gold, informe **Gold dos personagens** em **Jogo e regras**; o valor é salvo ao sair do campo ou pressionar Enter. Não distribuímos saldo inicial automático. A entrada padrão custa 20 gold, ajustável em valores pares de 2–10.000. Todos os selecionados precisam de saldo suficiente. É fictício, sem compra/saque/conversão; **Livre** e **Pontos** não exigem esse preenchimento.

Na mesa, **Controlar mão** alterna sua mão e as dos personagens autorizados. Só é possível agir quando a mão selecionada tem a vez. **Dobrar** recebe uma carta e para, dobrando valor/pontos; **Dividir par** cria no máximo duas mãos, resolvidas da esquerda para a direita. Cartas de outros humanos continuam privadas, mesmo para o anfitrião.

Banca manual mostra **Revelar banca**, **Comprar para a banca** ou **Finalizar banca**, conforme a regra de parar em 17. Em **Detalhes**, acompanhe o placar e use **Forçar parar a vez atual** ou **Encerrar partida**. Encerrar pede confirmação, cancela a rodada incompleta e devolve seus valores, preservando resultados concluídos e a sala.

**Próxima rodada** mantém pontos e saldos da partida, sem nova confirmação. Ao atingir o encerramento configurado, o resultado final aparece e o anfitrião pode voltar ao lobby. O gold final é conservado nessa sala para a próxima configuração; a ficha externa de RPG é atualizada pelo usuário. Reiniciar o servidor apaga salas, partidas e gold em memória. Regras aplicadas ficam salvas neste navegador e são reaproveitadas ao criar novas salas. Gold e personagens não são copiados entre salas.

Temporizador pode ser desligado ou ajustado de 15–300 segundos. Cada nova vez renova o prazo; ao acabar, a mão para (banca manual executa sua ação e devolve a vez quando ainda houver jogadores ativos). Falta de cartas cancela e devolve valores da rodada, sem contar pontos/vida/rodada. Critérios completos, limites e pagamentos em `docs/BLACKJACK_RULES.md`.

## Efeitos sonoros e animações

A música e a seleção de MP3 foram removidas por pedido do usuário. Há apenas efeitos curtos originais, sintetizados localmente com Web Audio: distribuição, compra, jogada, passar/parar, dobrar/dividir, inversão, salto, penalidade, última carta, desistência, vez, cancelamento e resultado. O áudio é liberado pelo primeiro toque/clique/tecla permitido pelo navegador. **Silenciar efeitos sonoros** funciona no topo; **Detalhes → Efeitos sonoros** ajusta volume. Essas escolhas ficam salvas neste navegador. Aba oculta ou conexão retomada não reproduzem uma fila de sons antigos.

Última Runa distribui sete cartas do monte aos assentos. Cartas jogadas saem do lugar de cada pessoa e aterrissam numa pilha central, que mantém até seis descartes públicos. Compras viajam com o verso; nenhuma animação recebe cartas secretas de outro humano. Preferência de movimento reduzido do sistema desliga voos, sem afetar as ações ou o relógio autoritativo.

## Administração e reconexão — Entrega 7

- Uma nova aba com a mesma identidade assume a conexão anterior, sem duplicar membro ou desistir. Recarregar/desconectar de verdade durante partida continua sendo desistência; reentrada pede aprovação e só participa da próxima rodada/partida compatível. Uma mão abandonada nunca é restaurada.
- **Desconectado** aparece imediatamente; **Ausente** após 30 segundos. Após 60 segundos sem anfitrião, o coanfitrião conectado/aprovado assume. Sem ele, assume o membro aprovado conectado mais antigo; sem candidato, a sala aguarda retorno. Coanfitrião tem prioridade, sem poderes administrativos antecipados.
- Em **Administrar [nome]** (•••), o anfitrião pode nomear coanfitrião, transferir anfitrião, desativar e expulsar. Transferência dá ao novo anfitrião o controle dos personagens e suas mãos; o anterior mantém apenas sua própria mão humana. Cartas de outros humanos permanecem privadas.
- **Desativar** encerra participação como desistência e deixa espectador com novo pedido. **Expulsar** também retira da sala e bloqueia aquela sessão, inclusive se reconectar/trocar apelido. Em **Sessões bloqueadas → Liberar entrada**, o anfitrião permite novo pedido; não aprova automaticamente. Sem login, o bloqueio identifica a sessão daquele navegador, não uma pessoa fora dela.
- **Desistir desta partida**, em Detalhes, mantém a pessoa na sala e aplica as mesmas regras de desistência. No 21, perde a mão/valor já comprometido; na Runa, cartas retiradas permanecem reservadas para pontuação, sem revelar faces.
- **Trocar jogo e voltar ao lobby** mostra confirmação: cancela rodada incompleta, reembolsa seu gold comprometido e preserva resultados anteriores, sala, código, pessoas e personagens. As regras do próximo jogo ficam no lobby.
- Somente regras efetivamente aplicadas pelo anfitrião são guardadas como preferências. Ao criar outra sala, elas são validadas e copiadas atomicamente. Identidade e preferências são locais por origem/endereço: localhost e IP LAN têm armazenamentos distintos. Reiniciar o servidor continua apagando salas e partidas.

Encerre com `Ctrl+C`. Não são necessárias instalações globais nem serviços de banco externos. O SQLite do cadastro é integrado ao Node 24. O `.npmrc` mantém o cache npm em `.cache/npm`; os navegadores de teste também ficam nesta pasta do projeto. `npm ci` exige o `package-lock.json` incluído; `npm install` é usado ao alterar dependências.

## Testar

```sh
npm run test:browsers
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run test:e2e:production
```

Ou, após instalar Chromium, execute `npm run check` para toda a sequência. `npm test` roda testes unitários e integração com servidor e sockets reais. Playwright cobre desktop, celular em paisagem, convites, aprovação/rejeição, saída/encerramento e identidade em navegadores independentes, além da fundação. Também cobre catálogo, teclado/foco, configuração sincronizada, início direto, jogadas, mãos privadas, áudio, rotação, movimento reduzido e assentos de dez jogadores nas bordas. Os testes E2E iniciam e encerram seus próprios servidores nas portas **4173, 4101 e 4102**, separadas do desenvolvimento em 5173/3001. Não reutilizam nem encerram seu servidor aberto. O teste de produção exige `npm run build` antes. Não confundir contextos de navegador com dois dispositivos físicos.

`npm run test:watch` compila shared e acompanha testes unitários/integração. Relatório E2E: `playwright-report/index.html`; evidências de falhas: `test-results/`. O workflow GitHub Actions configura a suíte em Linux e Windows/Node 24 quando um remoto for autorizado e configurado; execução local não comprova execução na nuvem.

## Validar na LAN — aceite manual necessário

1. Execute `npm run dev` no computador servidor. Use uma rede privada de confiança.
2. Copie um endereço **LAN** mostrado no terminal ou na seção **Na mesma rede**, por exemplo `http://192.168.1.10:5173`. Se houver VPN/adaptadores virtuais, escolha o IPv4 do Wi-Fi/Ethernet compartilhado com o outro aparelho.
3. No computador, abra a página e confirme **Conectado** e **Resposta recebida**.
4. Em um **segundo dispositivo físico**, no mesmo Wi-Fi/cabo, abra o mesmo endereço LAN. `localhost` no celular aponta para o próprio celular.
5. Confirme **Conectado** e **Resposta recebida** também nele. Registre dispositivo, navegador, endereço, data e resultado em `docs/PROGRESS.md`.

O usuário confirmou o acesso da E1 pelo celular em **http://192.168.1.3:5173**. Esse IP depende da rede e pode mudar. Os demais endereços detectados pertencem a outras interfaces e podem não funcionar no celular. O teste automatizado por IPv4 local verifica a interface do próprio computador e não substitui o segundo aparelho.

## Usar salas — Entrega 2

1. No computador, informe um apelido e clique em **Criar sala**. O criador é o anfitrião e aparece como participante aprovado no lobby.
2. Compartilhe o **código de 8 caracteres**. No celular, abra o endereço LAN e preencha apelido/código para entrar.
3. Alternativamente, clique em **Convidar**, escolha o endereço LAN correto e copie o **link de convite** `/?room=CODIGO`. O link preenche o código; o convidado ainda informa o próprio apelido. `localhost` só funciona no computador servidor.
4. O convidado entra como **espectador**, com solicitação automática. O anfitrião pode **Aprovar** ou **Rejeitar**. A decisão aparece nos dois dispositivos sem atualizar a página.
5. O convidado pode **Sair da sala**. O anfitrião pode **Encerrar sala**, com confirmação, retornando todos ao início. Para sair como anfitrião, use encerramento explícito; não há transferência manual/automática nesta entrega.

As salas aceitam até 20 membros, incluindo o anfitrião e espectadores. Membros temporariamente desconectados continuam registrados e ocupando sua vaga até saída explícita ou encerramento, para preservar a identidade no lobby. Não há TTL ou política de limpeza automática inventada; a decisão PD-07 continua pendente. Presença é mostrada imediatamente como conectada/desconectada; ausência aparece após 30 s e sucessão após 60 s segue a política aprovada da E7.

O token temporário opaco fica no navegador, por origem, sem login. Recarregar preserva identidade e sala enquanto o processo servidor existir. Se um convidado desconectado retornar, volta como espectador com novo pedido de aprovação. Nova aba da mesma origem assume essa identidade; a aba antiga perde o controle. Para simular pessoas diferentes no mesmo computador, use navegadores ou perfis/janelas privadas independentes. Limpar o armazenamento ou trocar de origem/dispositivo cria outra identidade; a conta opcional recupera apenas nome/foto, não o acesso à sala nem a mão abandonada.

Em HTTP LAN, o navegador pode não disponibilizar a área de transferência. **Copiar link** seleciona o texto e orienta a cópia manual nesses casos. Armazenamento bloqueado também é informado: a identidade permanece apenas durante a página atual. Reiniciar o servidor apaga salas e sessões; tokens antigos são substituídos, sem restaurar poderes de anfitrião. Aprovação no lobby não garante vaga na rodada: o host escolhe o roster de até 10 participantes antes de iniciar.

## Lobby e visual atual

O lobby foi simplificado por solicitação do usuário. A cena ilustrada e os hotspots deixaram de ser a navegação da sala. A lista de pessoas, aprovação e botão **Iniciar partida** são a tela principal.

Em **Jogo e regras**, o anfitrião escolhe 21 ou Última Runa, ajusta vagas e configura as regras do jogo escolhido. Convidados veem alterações em tempo real, sem poder configurar. Os cinco jogos futuros ficam apenas no catálogo e não podem criar salas nem receber comandos de jogo. A banca do 21 pode ser automática/manual, seguindo parar em 17 ou mais.

A partida tem mesa em **2.5D**, com perspectiva, aro/espessura, sombras e iluminação. Jogadores ficam nas bordas, sua mão e seu lugar ficam próximos de você, e a banca fica na cabeceira. Cartas têm distribuição/virada animada, turno realçado e feedback de resultado. Movimento reduzido do sistema é respeitado. Não há avatares personalizados ou informação privada nova.

Veja `docs/DESIGN.md` para referências e decisões. Os alvos de toque continuam apropriados a paisagem; detalhes são retráteis, sem voltar a mostrar o site durante a partida.
Se não abrir: confira o IP, as portas, os processos e se a rede de convidados/AP isola clientes. VPNs podem interferir. Se o Windows pedir permissão ao Node, avalie liberar acesso em **rede privada**. Este projeto não altera firewall, roteador ou configuração de rede. Não é preciso encaminhar portas para a internet.

## Configurar e executar o build

Os padrões funcionam sem `.env`. Se precisar, copie `.env.example` para `.env` **nesta raiz**:

| Variável | Padrão | Uso |
| --- | --- | --- |
| `HOST` | `0.0.0.0` | Interface de escuta HTTP/Vite |
| `PORT` | `3001` | Porta Node, inclusive produção |
| `WEB_PORT` | `5173` | Porta Vite e links LAN em desenvolvimento |
| `API_PROXY_TARGET` | `http://127.0.0.1:3001` | Destino interno do proxy; acompanhe mudanças de `PORT` |

Variáveis do processo têm precedência sobre `.env`. Reinicie `dev` ao alterar configuração. Porta ocupada causa erro em vez de mudar silenciosamente o endereço. `HOST=127.0.0.1` restringe a execução ao próprio computador; use `0.0.0.0` para LAN. A descoberta lista interfaces disponíveis; não garante roteamento nem regras de firewall.

```sh
npm run build
npm start
```

Em produção, abra `http://localhost:3001` ou o IPv4 LAN na porta `3001`. O Node serve o React compilado e Socket.IO na **mesma porta**; Vite não é necessário. `npm start` define modo produção e carrega `.env`. Para publicar no futuro, será necessário escolher hospedagem compatível com Node/WebSocket, HTTPS e proxy adequado; nenhum deploy está incluído na E1.

`GET /api/health` informa saúde HTTP e `GET /api/network` os endereços LAN. Ambos não usam cache. Eventos Socket.IO são contratos próprios e não WebSocket bruto.

## Organização e limites

```text
apps/web/          React + Vite, catálogo, lobby/mesa, UI e sessão
apps/server/       HTTP, Socket.IO, salas e sessões em memória
packages/shared/   DTOs públicos, comandos e validação runtime Zod
packages/game-core/ Contrato modular e embaralhamento reutilizável
packages/game-21/   Motor puro do Blackjack e visões pública/privada
packages/game-uno/  Motor da Última Runa, efeitos, campeonato e projeções
tests/unit/        Contratos, configuração, descoberta LAN
tests/integration/ HTTP e múltiplos sockets reais
tests/e2e/         Navegadores desktop/celular, dev e produção
docs/             PRD, backlog, arquitetura, progresso e aceite LAN
.github/workflows/ CI básica
```

Salas, sessões e partidas vivem somente em memória; reiniciar o processo perde esse estado. Não há suporte comprovado a 1.000 usuários. O Git foi inicializado localmente; não foi criado repositório GitHub, commit ou push. O remoto deverá ser **privado**, com autorização explícita para criação/publicação.

Antes de qualquer nova entrega, consulte `docs/PRD.md`, `docs/ROADMAP.md` e `docs/PROGRESS.md`. E8 e os ajustes de marca, catálogo e controle da Runa foram autorizados. Regras aprovadas em `docs/PRD.md`, `docs/DISCARD_RULES.md` e `docs/BLACKJACK_RULES.md`. Aceite e pendências de validação real/CI remota em `docs/PROGRESS.md`.




## Confraria Arcade — revisão da Entrega 8

O nome exibido é Confraria Arcade. Pasta confrade-arcade, pacotes @confrade/* e chaves locais de sessão/preferências permanecem estáveis para preservar instalação e identidade. Os dez anúncios não habilitam jogos novos; os únicos jogos disponíveis são 21 e Última Runa. Música continua removida.

Na Runa, **Mãos do mestre** aparece aberto para o anfitrião que controla personagens, mostrando sua própria mão e todas as mãos autorizadas desses personagens. Cada linha tem nome, quantidade e indicação da vez. Os adversários humanos não aparecem com faces privadas nesse painel. Somente o mestre atual recebe essa visão; coanfitrião/espectador não ganha acesso antecipado.

A mão selecionada acompanha automaticamente a vez de quem você controla. O aviso **Você joga como [nome]** identifica a mão em jogo. Consultar outra mão vale só para o turno atual; **Voltar à mão da vez** retoma o controle correto. Na próxima vez, a seleção automática volta a prevalecer. Não há IA: o mestre ainda escolhe cada jogada. Os assentos permanecem fixos, e as cartas saem do lugar do ator real. O painel pode ser recolhido para ampliar a mesa e tem rolagem quando há muitas mãos/cartas.

Avisos de conexão aparecem também dentro da mesa. Queda oculta dados privados e bloqueia ações; retorno não restaura mãos abandonadas. Quando a conexão é recusada por capacidade/limite, **Tentar novamente** permite nova tentativa.

Comandos adicionais, após o build:

~~~sh
npm run build
npm run smoke:production
npm run test:load
npm run audit:runtime
~~~

Carga curta: npm run test:load -- --stages=10,50 --iterations=2. Os scripts usam processos próprios, portas livres de loopback e encerram somente seus recursos. Resultados e limites em docs/LOAD_TEST_RESULTS.md, docs/SECURITY.md e docs/CI.md. O benchmark de 1.000 conexões é sintético e local; não comprova igual capacidade em Wi-Fi, hospedagem externa ou sessão prolongada.

Para hospedar depois por proxy/HTTPS, mantenha WebSocket/upgrade e timeouts apropriados, configure HOST/PORT e inclua a origem exata em ALLOWED_ORIGINS. O backend não confia em X-Forwarded-For; limites agregados podem ver o IP do proxy. Valores e tetos estão em .env.example/SECURITY.md. Não houve deploy nem modificação de firewall. Reinício continua apagando salas/partidas em memória.

## Perfil e cadastro opcionais com foto

Use **Perfil** no topo para guardar nome e foto neste navegador. É opcional: escolher um jogo ou abrir convite continua pedindo somente apelido. São aceitos JPG, PNG e WebP até 5 MB; o navegador recorta e converte para miniatura JPEG quadrada de 96 pixels, limitada a 12.000 caracteres. O original não é enviado. A miniatura aparece no lobby e nos assentos de jogo; falha de imagem usa iniciais.

Você pode salvar somente neste navegador ou criar uma conta opcional com identificador (3–24 letras/números/_ sem acentos) e senha (12–128 caracteres). Na seção **Conta opcional**, use **Cadastrar e usar perfil** ou **Já tenho conta**. Ao entrar em outro navegador/aparelho conectado ao mesmo servidor, o perfil e a foto são recuperados. **Salvar perfil na conta** atualiza os dois; **Sair da conta** encerra o login e remove o perfil local; **Excluir minha conta** exige senha, apaga o cadastro e revoga seus logins. Não há e-mail/recuperação de senha nesta versão: guarde suas credenciais.

O cadastro persiste em `.data/accounts.sqlite` dentro do projeto (ignorado no Git). Não é um serviço na nuvem: outro servidor terá seu próprio banco. Nome, miniatura e hash da senha persistem; salas, mãos, gold e aprovação continuam em memória e vinculados à sessão do jogo. Login não recupera mão abandonada nem contorna aprovação do mestre. Documentação e backup/exclusão em docs/ACCOUNTS.md.

Sem conta, **Apagar perfil local** remove o perfil deste navegador; o último apelido continua preenchido. As alterações valem para próximas entradas. Miniaturas já compartilhadas na sala são públicas por identificador até reiniciar; sair/excluir cadastro não apaga retroativamente essas cópias. Retratos independentes por personagem, recuperação por e-mail e hospedagem estão no plano futuro.

## Próximos passos e validação pendente

O usuário relatou falha de acesso no celular nesta versão; acesso pelo próprio PC foi confirmado, mas não substitui o aceite físico. Consulte docs/LAN_DIAGNOSTIC.md. E8 permanece com P-16 físico e P-14/F-01 remotos em aberto. As perguntas foram guardadas em docs/PENDING_DECISIONS.md enquanto o usuário está ausente. O plano para aprimorar 21 e Última Runa durante sessões de RPG está em docs/NEXT_STEPS.md; não implementa os anúncios Em breve.

## Ler a jogada e trocar de personagem

Nos dois jogos, a mão selecionada acompanha imediatamente o próximo personagem controlado. Uma câmera suave dá profundidade à mesa e o quadro **Última jogada** mantém o resumo da mão anterior por cerca de três segundos. No 21, esse quadro conserva a carta que estourou e seu total. Nome, tipo de personagem, número da mão dividida e total ficam acima das cartas. Os assentos físicos permanecem estáveis ao controlar NPCs.

Ações válidas ficam disponíveis durante distribuição e transições; as animações não consomem uma espera obrigatória do turno. O prazo continua sendo o do servidor e aparece junto do participante ativo. Movimento reduzido retira deslocamentos/voos, preservando cartas, mensagens e comandos. Seleção manual permite consultar outra mão; na próxima vez controlada a escolha automática retorna. Desconexão/remoção/transferência revoga cartas imediatamente. O resumo nunca guarda uma cópia antiga de cartas privadas.

A reformulação usa somente as regras existentes. Detalhes da auditoria, apresentação e validação em [docs/OVERHAUL.md](docs/OVERHAUL.md). As superfícies, cartas, efeitos e sons são originais do projeto; nenhuma mídia das referências comerciais é incorporada.
