# Reformulação das partidas — 29/11/2026

Autorização: usuário pediu aplicar o anexo “Overhaul da experiência de jogo”. Escopo: partidas de 21/Última Runa e componentes compartilhados diretamente associados. Preservar regras, opções, governança, conta, lobby, início, protocolos e privacidade. Marca vigente: Confraria Arcade. Música continua removida.

## Auditoria

- Toolbar, seletor e painéis competem com a mesa. Identidade depende de mensagens repetidas.
- Layout atual concentra adversários em duas colunas, independentemente da lotação.
- Muitas folhas de estilo globais corrigem as mesmas posições por sucessivas exceções.
- A câmera atual é uma translação genérica; pausas de 2,2 s + 850/300 ms bloqueiam jogadas enquanto o prazo autoritativo continua. Remover esse custo mecânico.
- Runa tem voos por eventos públicos e deduplicação, mas os lotes sucessivos não compartilham uma fila de apresentação. Efeitos de reversão/bloqueio/cor são pouco específicos.
- 21 anima a montagem de cartas, sem coreografia espacial completa de compra/revelação/resultado.
- Som usa diferenças de snapshots, separado das aterrissagens visuais.
- Cartas inválidas são desabilitadas sem explicar o motivo no toque/teclado.

## Direção

Mesa de taverna fantástica em 2.5D; madeira, tecido, couro e bronze, luz localizada e ornamentos discretos. Tipografia legível; cartas centrais com forma/símbolo além da cor. Ações junto à mão; ferramentas do anfitrião no painel separado. Mestre mantém visão de todas as mãos próprias/NPCs autorizadas. Espectador recebe panorama público.

Referências conceituais, sem copiar assets/regras: [UNO Ubisoft](https://www.ubisoft.com/en-us/games/uno), [Hearthstone](https://hearthstone.blizzard.com/), [Balatro](https://www.playbalatro.com/), [Legends of Runeterra](https://playruneterra.com/). Arte/código e sons produzidos no projeto; nenhuma mídia dessas marcas é incorporada.

## Tarefas em etapas jogáveis

- [x] O-01 Auditar componentes, animações, áudio, contratos e decisões anteriores.
- [x] O-02 Definir direção visual e critérios de aceite.
- [x] O-03 Organizar mesa, assentos, identidade, relógio e controles por densidade.
- [x] O-04 Coreografar eventos públicos, deduplicação, cancelamento e recuperação visual sem bloquear comandos válidos.
- [x] O-05 21: distribuição, compra, revelação, total, divisão, resultado e gold contextual.
- [x] O-06 Runa: descarte/compra, reversão, bloqueio, penalidade, cor e anúncio; feedback de carta inválida.
- [x] O-07 Polir materiais, cartas, microinterações e efeitos sonoros com volume/mute.
- [x] O-08 Validar humanos/NPCs/espectadores, rede, transferências, encerramentos e privacidade.
- [x] O-09 Executar regressão e revisar visualmente desktop/paisagem em mesas pequenas e cheias.

## Aceite

Nos dois jogos é possível reconhecer ator, acontecimento e ação disponível sem ler um painel. Ações válidas não aguardam um timeout cosmético; relógio continua sendo o do servidor. Efeitos usam somente informação pública ou a projeção privada atualmente autorizada; perda de papel/conexão não retém cartas em animações. Eventos duplicados não repetem efeitos; nova rodada cancela trabalho antigo; reconexão não reproduz histórico perdido.

21: 1–10 ativos (competitivo mínimo 2), banca automática/manual, dobrar/dividir, pontos/vidas/gold e cancelamentos. Runa: 2–10, efeitos e empilhamento conforme opção, anúncio/penalidade e campeonatos. Testar mouse/toque/teclado, movimento reduzido, 2/4/10 participantes, nomes longos e múltiplos NPCs. Não considerar compilação como prova de acabamento.

P-14/F-01 e P-16 permanecem pendentes de validação externa; este trabalho não presume runner remoto ou aparelho físico adicional.

## Resultado da validação local

A última revisão visual compactou também a banca do 21 em altura curta, separando rótulo, cartas e total do aviso de turno. Os 16 casos de composição foram repetidos em desenvolvimento e produção após esse ajuste, com nomes visíveis/distintos e a área inteira da banca incluídos nas medidas de aceite. Repetições não aumentam a contagem de casos únicos abaixo.

216 testes Vitest aprovados (173 unitários e 43 de integração, 23 arquivos), 84 E2E em desenvolvimento e 84 E2E com frontend/servidor compilados: **384 casos**. Lint sem avisos, tipagem estrita de web/servidor/testes, builds web/servidor e smoke pelo entrypoint real aprovados. Não houve mudança nos pacotes de regras ou contratos.

Playwright Chromium validou humanos independentes, espectadores, vários NPCs, resultados/campeonatos, controles de anfitrião, expulsão/transferência, reconexão/nova aba, privacidade, volume/mute e movimento reduzido. A matriz de composição cobre 2/4/10 participantes em ambos os jogos, com 1440×900, 915×412 e 667×375; mede limites/sobreposição de assentos, mão versus controles, centro versus mão, nomes distintos e overflow. Capturas reais foram revisadas. Voos de descarte também têm origem/duração/destino conferidos.

Problemas encontrados e corrigidos: sobreposição do turno no 21 dividido por seletor legado; painel do mestre interceptando controles da lateral; rolagem oculta da mesa disparada pelo foco; nomes compactos ocultos em altura curta; mão ultrapassando a faixa de controles; revelação pública da banca escolhendo a última compra em vez da carta originalmente oculta; bloqueio após inversão em lote de rede; e aviso de nova vez quando um salto mantém o mesmo ator.

A fila visual termina por Animation.finished; os prazos cosméticos servem apenas ao resumo/câmera e nunca liberam comandos. Em uma rajada, a fila limitada pode abreviar efeitos antigos, mantendo o quadro atual do servidor. O quadro Última jogada dura cerca de três segundos e pode ser recolhido; ele não congela a mão seguinte.

Comandos disponíveis: npm run lint, npm run typecheck, npm test, npm run build, npm run test:e2e, npm run test:e2e:production e npm run smoke:production. Na sessão com filesystem restrito, TEMP/TMP foram direcionados para .cache/tmp dentro do projeto e npm.cmd/npx.cmd usados no PowerShell. Logs locais ignorados em .cache/qa/overhaul-*.log; capturas/relatório em test-results e playwright-report.

Limites: telas de celular são emuladas no Chromium, sem novo aparelho físico ou validação Safari/Firefox nesta revisão. Não há novo benchmark/carga nem CI remota; números de carga anteriores continuam históricos. P-14/F-01 e P-16 permanecem abertos. A implementação local fica disponível em http://localhost:5173, com o servidor de desenvolvimento mantido em execução.
