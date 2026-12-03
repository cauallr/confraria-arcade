# Entrega 8 — aceite da Confraria Arcade

Data: 21/11/2026. Implementação local validada; encerramento da entrega continua pendente dos itens externos abaixo. Não confundir código/testes locais prontos com aceite completo do lançamento.

## Pedidos incorporados

- Runa: troca automática da mão do mestre/NPC por turno, aviso explícito e consulta manual somente no turno atual. Retorno de mão abandonada não prende seleção antiga.
- Painel privado aberto com todas as mãos autorizadas próprias/NPCs; apenas o mestre atual o recebe. Humanos adversários continuam privados. Transferência retira o painel do antigo mestre imediatamente.
- Assentos físicos estáveis e apenas o jogador real da vez destacado. Animações partem desse assento. Nomes/contagens compactos identificáveis em mesas cheias, sem cartões sobre a mão principal.
- Confraria Arcade como marca; entrada por código antes da apresentação/catálogo; mais cinco anúncios, dez no total, sem novos jogos disponíveis.
- Música removida, efeitos com mute/volume, feedback de resultado, avisos de conexão e nova tentativa para erro de capacidade.
- Botões/mensagens dentro da cena dos dois jogos, sem rodapé externo. Corrigida sobreposição do aviso de turno no 21 dividido.
- Perfil local ou cadastro opcional com identificador/senha e foto, login entre navegadores no mesmo servidor, edição, logout e exclusão. SQLite local isolado da sessão/cartas/gold; entrada por apelido preservada.
- Plano de aprimoramento para sessões de RPG em NEXT_STEPS.md; decisões futuras em PENDING_DECISIONS.md enquanto o usuário está ausente.

## Critérios P-01–P-16

| ID | Estado | Evidência |
| --- | --- | --- |
| P-01 | Implementado/revisado | Identidade medieval moderna 2.5D, marca consistente, cartas e painéis próprios; capturas desktop/paisagem revisadas. |
| P-02 | Implementado/testado | Distribuição, compra, descarte, virada no 21, turnos e movimento reduzido; origem de cartas conferida pelo navegador. |
| P-03 | Implementado/testado | Resultado/vitória/derrota, partículas e feedback; cartas/configuração não dependem da animação. |
| P-04 | Cancelado pelo usuário | Música/MP3/gerador/dependência retirados; não reintroduzir. |
| P-05 | Implementado/testado | Web Audio real, sons distintos, mute/volume persistidos, sem replay após reconectar. |
| P-06 | Implementado/testado | Queda/reconexão/retorno visíveis; dados privados limpos e ações bloqueadas. |
| P-07 | Revisado/testado | Desktop, 915×412 e 667×375, mestre com dez mãos, teclado/toque, sem overflow ou assentos sobre a mão. |
| P-08 | Revisado | Foco, nomes acessíveis, modal/teclado, contraste de paleta e redução de movimento; não é certificação WCAG completa. |
| P-09 | Implementado/testado | Identidade/socket ativo, papéis, revisões, DTOs privados, origem e autorização de todos os comandos. |
| P-10 | Implementado/testado | Limites configuráveis, contagem de mensagens inválidas/sem ack, tetos de conexões/sessões/salas, 16 KiB, erros limitados. |
| P-11 | Aprovado localmente | 203 Vitest e 68 E2E por modo dev/produção; regressões de Runa/21/salas/privacidade/áudio. |
| P-12 | Executado | Carga 10/50/100/200/500/1000, isolamento/segredos e métricas; LOAD_TEST_RESULTS.md. |
| P-13 | Aprovado localmente | Build, variáveis e entrypoint real de produção com HTTP/bundle/CSP/Socket.IO/21; desenvolvimento nativo Node 24 verificado. |
| P-14 | Parcial | Workflow push/PR Linux/Windows pronto, actions fixadas, leitura mínima e pipeline local aprovado; nenhum runner GitHub executado sem remoto autorizado. |
| P-15 | Documentado | README, CI, SECURITY, LOAD_TEST_RESULTS, PRD, ROADMAP, PROGRESS e arquitetura. |
| P-16 | Pendente | Usuário confirmou parcialmente troca de mão no PC e relatou que os links não abriram no celular; teste físico dos dois jogos permanece pendente. |

## Evidências locais

npm run check terminou com código 0: 198 testes Vitest (155 unitários + 43 integração, 21 arquivos), 64 E2E desenvolvimento e 64 E2E produção, 326 casos entre os modos. Inclui cadastro opcional, miniaturas e controles dentro da cena. Registro em .cache/qa/e8-release-check.log. Após o ajuste cosmético final dos campos/header do perfil, lint/build web e 18 regressões focadas de entrada/perfil/Runa passaram novamente em cada modo.

O smoke final de produção passou usando processo/porta próprios, Origin correto, frontend compilado, rodada de 21 e ciclo completo de cadastro/login/logout/exclusão no entrypoint real (optionalAccountLifecycle:true). O desenvolvimento real foi reiniciado depois de identificar e corrigir sintaxe incompatível com o TypeScript nativo; erasableSyntaxOnly impede a regressão no backend.

QA de rede no próprio computador: contextos independentes em 192.168.1.3:5173, zero pageerrors, efeitos reais, painel privado e geometrias conferidos. Em mesas com dez mãos, nenhum nome de assento sobre a mão principal nos dois tamanhos menores. Isso não é sessão com dois aparelhos físicos. Capturas/logs em .cache/qa são ignorados.

Amostras de contraste texto/cor: Brasa 5,30:1; Maré 5,66:1; Musgo 5,14:1; Ametista 6,05:1; nome no painel privado 15,45:1. Tons do coringa também usam a paleta escurecida. Amostras pontuais não certificam todos os pixels/estados da interface.

Carga local: 1.000 conexões em 50 salas, ping p95 51,57 ms e ação p95 115,36 ms, pico RSS 152 MB, zero erros de protocolo. Limites de IP são ampliados somente no gerador de teste; detalhes e restrições no relatório. npm audit do grafo completo e de execução retornaram zero vulnerabilidades na consulta registrada.

## Fechamento ainda necessário

1. P-16: receber o relato do dono do produto sobre sessão real com jogadores/dispositivos diferentes nesta versão, incluindo 21, Runa, mãos/NPCs e privacidade. Registrar aparelhos/navegadores quando informados, sem inventar medições.
2. P-14/F-01: autorizar e configurar repositório GitHub privado, publicar o conteúdo revisável e observar a execução real da CI. Nada foi criado, comitado, enviado ou publicado remotamente nesta conversa.

Não iniciar trabalho em outros jogos nem declarar a E8/MVP encerrada automaticamente. O produto local está disponível para validação e os critérios acima deixam claro o que foi e o que não foi comprovado.

## Verificação da continuação

Cadastro persistente em SQLite, foto entre navegadores, exclusão/revogação/expiração e entrada anônima aprovados. Editor e início revisados em 375×812 sem overflow ou pageerrors. Runa novamente revisada em 915×412 e 667×375 com dez mãos: zero sobreposições de nomes sobre a mão, sem overflow. Carga final repetida até 1.000 conexões: ping p95 29.53 ms, ação p95 66.14 ms, pico RSS 157 MB, zero erros. Esta carga não inclui logins simultâneos/fotos e não substitui P-16 físico.

## Revisão posterior de ritmo/câmera

Correção explicitamente solicitada pelo usuário: 21 conserva a carta/total antes de trocar, identifica personagem/índice e mantém assentos; ambos os jogos usam leitura de 2,2 s, câmera de 850 ms e entrada de 300 ms, com Continuar opcional. Runa desacelera voos/distribuição e ordena descarte antes da penalidade. Movimento reduzido e privacidade permanecem ativos, sem pausar o relógio do servidor.

Validação atual: 203 Vitest + 68 E2E desenvolvimento + 68 E2E produção = 339 casos aprovados. Lint/tipos/build e smoke real de produção aprovados. A sobreposição detectada no primeiro check foi corrigida, e todas as suites foram executadas novamente por etapas. Detalhes em PROGRESS e registro ignorado .cache/qa/hand-camera-verification.json. P-14/F-01 e P-16 continuam abertos.


## Revisão vigente das partidas — 29/11/2026

O anexo Overhaul foi aplicado. A política de bloquear ações por 2,2 s + câmera/entrada descrita acima foi substituída: mão atual e comandos válidos acompanham o servidor imediatamente; resumo anterior/câmera são cosméticos. Mesa, efeitos, mão e administração foram reformulados sem modificar regras/backend/protocolos. Auditoria e aceite da revisão em OVERHAUL.md.

216 Vitest + 84 E2E desenvolvimento + 84 E2E produção = 384 casos aprovados. Lint, tipagem, builds web/servidor e smoke de produção passaram. Composição/privacidade/reconexão/mestre/NPCs/movimento reduzido/áudio revisados, com capturas e medidas em 2/4/10 participantes. P-14/F-01 e P-16 continuam abertos, pois teste automatizado de tela móvel não substitui aparelho físico e nenhuma CI remota foi executada.
