# Confraria Arcade no Vercel

O Vercel entrega o site Vite, a API e o Socket.IO na mesma origem. Um banco Upstash Redis conectado pelo Marketplace mantém contas, sessões, salas e partidas em andamento. Redis também coordena as atualizações entre instâncias. O cron do projeto processa prazos pendentes quando ninguém está conectado.

## Primeiro deploy

1. No time Pro do Ricardo, importe o repositório privado usando a conta GitHub dona do repositório. O dono precisa ter acesso ao time. Deixe a raiz na pasta principal do repositório, selecione a versão Node.js 24.x se o Vercel permitir a escolha pelo painel e mantenha o Fluid Compute habilitado. Os comandos de build, a Function e o cron estão no vercel.json.
2. Conecte o Upstash Redis pelo Marketplace. No projeto, confirme a presença de UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN. Configure ARCADE_REDIS_NAMESPACE com um nome exclusivo para o projeto, por exemplo confraria-arcade. A integração também pode fornecer as chaves com os nomes KV_REST_API_URL e KV_REST_API_TOKEN. Produção, desenvolvimento e cada branch de preview usam prefixos diferentes. Use banco separado para preview se o time de desenvolvimento não deve ter acesso ao Redis de produção.
3. Cadastre CRON_SECRET no ambiente de produção com 32 ou mais caracteres aleatórios para autenticar o cron. Nos domínios personalizados, liste as origens HTTPS exatas em ARCADE_ORIGINS, separadas por vírgula. Por padrão, o app aceita o endereço de deploy e o alias de branch que o Vercel fornece, além da URL de produção nos deploys de produção. Habilite a exposição das variáveis de sistema do Vercel.
4. No primeiro Preview, verifique GET /api/health, cadastro e login, criação da sala, entrada pelo convite, aprovação, partida e reconexão em dois navegadores. Confirme que o espectador não recebe cartas privadas. Em uma segunda janela, teste a reconexão após uma troca de deploy com o mesmo ambiente e prefixo. O cron roda em produção, portanto teste também uma transição com prazo depois de publicar.
5. Depois da validação em produção, aponte o domínio público para o Vercel e retire o serviço do Render. O Blueprint do Render usava armazenamento em memória para cadastros e partidas. Redis inicia com dados novos.

## Operação

- WebSocket conecta diretamente pelo transporte websocket. A Function no Pro tem duração de até 800 segundos. Quando a conexão termina, o cliente reconecta e o servidor recupera a sessão pelo token. O servidor concede 30 segundos para retomar o assento após uma desconexão observada.
- Partidas ativas usam Redis em uma região. Mantenha a Function e o banco próximos e use o endpoint primário do banco. A versão atual atende um grupo pequeno, com até 25 salas e 100 conexões simultâneas. Monitore latência e consumo do Redis antes de elevar esses limites. A sincronização consulta o banco enquanto há jogadores conectados.
- O estado temporário expira após uma semana sem atualização. O cron limpa salas e sessões sem atividade conforme os prazos do jogo. As contas ficam no Redis até que sejam removidas pelo titular. Configure retenção e backups de acordo com o plano de armazenamento.
