# Segurança e limites — Confraria Arcade
## Visibilidade e revelação configuráveis - 07/12/2026

No 21, o anfitrião escolhe cartas escondidas, somente as duas primeiras de cada mão (incluindo mãos divididas) ou todas abertas. No modo de duas cartas, compras posteriores ficam ocultas para os demais, inclusive espectadores; total real e indicador de blackjack da mão parcial não são enviados. O controlador continua recebendo sua mão completa. A banca conserva sua revelação na própria vez.

Uma configuração independente define a revelação final: nunca (padrão), ao fim de cada rodada ou somente ao encerrar a partida. A última opção revela as mãos da última rodada, sem histórico de cartas das rodadas anteriores. O resumo mostra todas as mãos dessa rodada e seus resultados individuais, inclusive divisões; pode ser fechado/reaberto. Rodada cancelada mostra Sem resultado. Encerramento manual também conta como final de partida. A configuração é congelada ao iniciar e não concede controle adicional. Padrões anteriores permanecem escondido/sem revelação. Esta revisão prevalece sobre descrições antigas que mantinham cartas privadas mesmo ao final.


## Visibilidade configurável do 21 - 07/12/2026

O dono do produto autorizou cartas abertas no 21, inclusive para espectadores, como escolha explícita do anfitrião no lobby. Em cardVisibility=open, somente cartas/total/status/resultados dos participantes são adicionados à projeção pública. Isso não amplia controlledMatchHands nem a autorização de ações. A carta oculta da banca continua privada. Em hidden, nenhum campo de cartas é incluído nos participantes públicos; a regra permanece após o resultado. Configuração é congelada ao iniciar, e mudar de aberta para escondida requer outra partida. Runa permanece privada. Testes de transporte cobrem espectador, controle indevido e nova partida escondida após uma aberta. Esta exceção aprovada prevalece sobre afirmações históricas de mãos sempre privadas no 21.

## Publicação no Render - 03/12/2026

Configuração atual em RENDER.md. No Render, usar somente a origem HTTPS validada de RENDER_EXTERNAL_URL e eventuais origens HTTPS explícitas, cookies Secure e HSTS. Não descobrir permissões a partir de Host/headers encaminhados nem divulgar endereços LAN. Um único processo mantém partidas e cadastros em memória; não há disco/banco do PC na nuvem. Arquivos privados são excluídos da exportação e não são servidos pelo HTTP. O PC não precisa receber conexões externas.

O Blueprint reduz limites para um grupo pequeno, desativa deploy automático e não provisiona recursos pagos. Essas medidas não garantem proteção contra todo ataque. Auditoria de execução em 03/12/2026: zero vulnerabilidades reportadas após corrigir ws para 8.23.0 (GHSA-37g9-w4hg-h9qr), engine.io 6.6.13 e socket.io-adapter 2.5.9. O lockfile preserva as demais versões. Dependabot propõe atualizações sem merge automático. As seções antigas abaixo registram o ambiente local/histórico.

Revisão E8 em 21/11/2026. Partidas em memória, cadastro opcional em SQLite local e sem dinheiro real ou banco externo. Não há promessa de banimento de pessoa: expulsão bloqueia a sessão reconhecida naquela sala.

## Fronteiras e autorização

- Atores são obtidos do token opaco de 256 bits e socket ativo, nunca de actorId/hostId enviados pelo cliente. Nova aba assume antes de desconectar a antiga; o disconnect anterior não desiste a mão.
- create/join usam a própria sessão; somente host decide solicitações, configura, inicia, intervém, transfere, expulsa, libera e encerra. Coanfitrião não recebe poderes antecipados. leave/withdraw afetam somente a pessoa solicitante.
- Jogadas exigem mão controlada, participação aprovada quando humana, turno e revisão atuais; banca manual continua limitada pelas regras aprovadas. Configuração/roster de partidas ficam congelados.
- room:state contém só estado público. game:state é projetado por sessão; inclui roomRevision. Frontend descarta projeção privada incompatível. Expulso sai do canal antes de novas publicações. Novo host herda NPCs; antigo perde acesso imediatamente. Painel de mãos completo só é montado para o mestre atual e usa apenas o DTO privado autorizado.
- Eventos de animação da Runa contêm carta já jogada publicamente, ou jogador/quantidade de compra. Não contêm faces nem IDs das cartas compradas. Nenhuma regra é decidida pela animação.

## Validação e abuso

Todos os comandos usam união Zod estrita; campos extras de papel/identidade são rejeitados. UUIDs, apelidos, quantidades, enums, regras e revisões têm limites. Payload de entrada Socket.IO máximo de 16 KiB. Texto é renderizado por React/textContent; não há montagem de HTML de apelidos.

O perímetro conta também eventos inválidos, desconhecidos e sem acknowledgement. Janelas são limitadas em memória; desconexão remove o contador do socket. Endereço de origem é socket.handshake.address; X-Forwarded-For não é confiado. Atrás de Vite/proxy, usuários podem compartilhar o IP do proxy e os limites agregados. O operador ajusta limites pelo ambiente, sem mudar regras dos jogos.

| Variável | Padrão | Efeito |
| --- | --- | --- |
| MAX_CONNECTIONS | 2000 | Teto de sockets ativos; takeover de uma identidade ativa continua permitido no teto. |
| MAX_SESSIONS | 10000 | Teto de identidades em memória; identidades conhecidas continuam reconhecidas. |
| MAX_ROOMS | 250 | Teto de salas; fechar libera vaga. Não apaga automaticamente salas existentes. |
| CONNECTIONS_PER_MINUTE | 1200 | Tentativas aceitas por IP/minuto. |
| CREATES_PER_MINUTE | 30 | Pedidos de criação por IP/minuto. |
| EVENTS_PER_SOCKET | 120 | Eventos por conexão a cada 10 s, inclusive inválidos. |
| EVENTS_PER_IP | 20000 | Eventos agregados por IP a cada 10 s. |

O domínio mantém também 60 comandos válidos/10 s por sessão, deduplicação de 100 requestIds e revisões. SERVER_BUSY/RATE_LIMITED têm respostas limitadas, sem eco de segredos. A UI oferece tentar reconectar quando a capacidade recusa a sessão. Os tetos são operacionais, não garantia de desempenho; não alteram as 20 pessoas por sala ou os limites de jogo.

Não foi inventado TTL para salas/identidades: removê-las poderia invalidar bloqueios e recuperação aprovados. Reiniciar encerra todo o estado em memória. Limpeza automática continua sendo uma decisão de produto pendente (PD-07).

## Origem, produção e logs

O entrypoint permite origens exatas de localhost/IPs LAN na porta de execução. ALLOWED_ORIGINS acrescenta origens HTTP(S) exatas, separadas por vírgula e sem barra final, para proxy/HTTPS. Não aceita wildcard, credenciais ou caminho. Clientes não navegador sem Origin continuam sujeitos à mesma autorização; Origin não substitui token nem autenticação.

O frontend de produção recebe CSP com script-src self (sem inline script), object-src none, base-uri none, frame-ancestors none, form-action self e media-src none. Som é sintetizado localmente por Web Audio. Styles inline são permitidos para posições/cores React. Também são enviados nosniff, Referrer-Policy no-referrer e X-Frame-Options DENY. HTTPS/HSTS dependem da hospedagem futura; não se impõe HSTS ao HTTP da LAN.

Logs administrativos contêm ação e IDs, sem tokens/cartas/payload bruto. Erros externos são genéricos. .env, caches, navegadores, relatórios locais e node_modules são ignorados; .env.example só tem valores públicos de exemplo. Não há publicação remota nem alteração de firewall nesta entrega.

## Evidências

Testes cobrem limites por socket/IP/sessão/sala, origem externa, cabeçalhos, mensagem excessiva, JSON inválido e sem ack, takeover no teto, autorização, isolamento, desistência/reaprovação e perda de acesso depois de transferência. E2E cobre mestre/humano/espectador e painel privado.

npm audit --omit=dev --audit-level=high e npm audit (grafo completo) retornaram zero vulnerabilidades na consulta de 21/11/2026: 45 dependências de execução e 289 entradas totais reportadas pelo npm, incluindo desenvolvimento/opcionais. As dependências não foram atualizadas por força; os resultados completos estão ignorados em .cache/qa/e8-audit-*.json. Isso registra a consulta daquele dia, sem garantir ausência de falhas futuras.

## Miniaturas opcionais de jogador

Somente create/join aceitam avatarData validado. O navegador aceita JPG/PNG/WebP até 5 MB, recorta/reencoda para JPEG 96×96 e remove os metadados do original. No servidor, validação limita o texto a 12.000 caracteres, restringe o data URI a JPEG/base64 e verifica marcadores/dimensões máximas quadradas; não decodifica nem executa conteúdo enviado. Não aceita SVG nem URLs externas. A foto não participa de autorização.

AvatarStore mantém no máximo 2.048 miniaturas deduplicadas por hash em memória, sem salvar arquivos. Snapshots contêm somente identificador; GET/HEAD serve image/jpeg e nosniff, 404 para desconhecido. A URL da miniatura é pública a quem possui o identificador e permanece válida até reinício; apagar perfil local não revoga cópias/miniaturas já compartilhadas. O modal informa armazenamento local e exposição aos participantes. O cadastro opcional persiste perfil/miniatura no SQLite, com regras de acesso descritas em ACCOUNTS.md; as cópias públicas já usadas em salas não pertencem ao armazenamento privado da conta.

Cadastro opcional foi autorizado posteriormente: módulo accounts usa SQLite, scrypt assíncrono, tokens de cookie opacos com hash, SameSite/HttpOnly, expiração, revogação, confirmação de senha para excluir, limites de tentativas e validação de Origin/corpo. Em HTTPS configurar ACCOUNT_COOKIE_SECURE=true. Não são credenciais da sessão de jogo. Política, referências e retenção em ACCOUNTS.md. CSP permite img-src self/data/blob para a prévia de arquivos locais no editor; não libera scripts inline nem mídia externa.
