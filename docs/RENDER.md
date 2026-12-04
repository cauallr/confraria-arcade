# Hospedar no Render gratuito

## Serviço publicado em 03/12/2026

- Jogo: **https://confraria-arcade.onrender.com/**.
- [Painel do serviço](https://dashboard.render.com/web/srv-dc90850jo6nc73db5i7g) e [primeiro deploy bem-sucedido](https://dashboard.render.com/web/srv-dc90850jo6nc73db5i7g/deploys/dep-dc9085gjo6nc73db5jlg).
- Web Service Node, Free, Virginia; commit de aplicação `dfd017e31b406fcccf9db8bb68257c987cf75d97`, Node 24.23.0 no servidor. Build, health check e publicação aprovados. Auto-Deploy confirmado **Off** no painel.
- GitHub privado `cauallr/confraria-arcade`; aplicativo Render autorizado somente a esse repositório. Não foi enviado banco pessoal ou `.env` real.
- Verificação externa: HTML/HTTPS, CSP/HSTS, origem exata, ausência de endereços LAN/arquivos privados e cadastro temporário; três clientes Socket.IO independentes completaram rodada de 21 e ação de Runa com NPC, sem expor mãos privadas ao rival/espectador. A sala de QA foi encerrada. Isso não substitui P-16 em dois aparelhos físicos.

Para atualizar, use Manual Deploy no painel **entre sessões de RPG**. Enviar um commit não atualiza automaticamente o código em execução. O endereço público funciona sem seu PC ligado; cotas, hibernação e perda de dados ao reiniciar continuam aplicáveis.

Preparação autorizada em 03/12/2026. O objetivo é executar o jogo na infraestrutura do Render, sem túnel, encaminhamento de portas no roteador, agente de deploy, chave SSH ou conexão de entrada no computador pessoal. O PC pode ficar desligado após a publicação. O site público e as dependências continuam exigindo manutenção; este documento não promete ausência de ataques.

## Contas e acesso

1. Use uma conta no [GitHub](https://github.com/) e ative a autenticação em duas etapas.
2. Crie um repositório **privado**, inicialmente vazio, chamado `confraria-arcade`. A raiz publicada deve conter `package.json`, `package-lock.json` e `render.yaml`, com `apps/` e `packages/` ao lado.
3. Crie/acesse a conta no [Render](https://dashboard.render.com/) usando o GitHub. Autorize o aplicativo Render somente para esse repositório. Não conceda acesso a todos os seus repositórios por conveniência.
4. Senhas, códigos de login, tokens e chaves não devem ser enviados no chat, colocados nos arquivos ou no Git.

O repositório privado limita quem vê o código. O endereço do jogo será público: pessoas com o endereço podem acessar a plataforma. A aprovação de jogadores pelo anfitrião e a privacidade de cartas continuam sendo as do jogo; não há uma senha global nova nem uma garantia de bloqueio de pessoas por IP.

## Preparar os arquivos para envio

Na raiz de `confrade-arcade`:

```powershell
npm.cmd run prepare:render
```

O comando cria uma nova pasta em `.cache/render-upload/` e imprime seu caminho. Não faz login, commit, push, deploy ou exclusão. Essa é a cópia que deve ser enviada ao repositório privado. Ela inclui somente as pastas de fontes/documentação/testes/scripts e os arquivos de configuração explicitamente permitidos.

Ficam fora: `.git`, `.data`, bancos SQLite, `.env` reais, chaves privadas, caches, dependências, builds, capturas e relatórios de execução. Links simbólicos e arquivos com sinais conhecidos de credenciais interrompem o preparo. Essa detecção é auxiliar: revise os arquivos selecionados e não adicione dados pessoais a fontes/documentos. O manifesto de hashes fica apenas em `.cache/qa/render-package.json`, fora da cópia.

Se o envio for feito pelo site do GitHub, envie os arquivos e as pastas **de dentro** da cópia, preservando `.github`, `.gitignore`, `.npmrc` e `.env.example`; não envie a pasta superior como uma subpasta extra. O GitHub pode limitar o número de arquivos por lote; envie em lotes ou use Git. Não envie um ZIP como único arquivo do repositório. Somente publicar os arquivos não liga seu computador ao Render.

## Criar o serviço

Preferencialmente use **New → Blueprint**, selecione o repositório privado e confirme o `render.yaml` da raiz. Revise que há **um único Web Service no plano Free**, sem banco gerenciado, disco persistente ou outro serviço pago. O primeiro Apply/Deploy publica o site. Atualizações posteriores são manuais para evitar reiniciar partidas ao enviar um commit.

Se usar **New → Web Service**, replique os valores do Blueprint:

| Campo | Valor |
| --- | --- |
| Language / Runtime | Node |
| Root Directory | Vazio, quando o repositório tem a estrutura descrita acima |
| Build Command | `npm ci --include=dev && npm run build && npm prune --omit=dev --ignore-scripts` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |
| Instance Type | Free |
| Region | Virginia, se disponível no plano escolhido |
| Auto-Deploy | Desativado |
| Instances | Uma |

Variáveis do ambiente: copie as do `render.yaml`, incluindo `NODE_VERSION=24`, `NODE_ENV=production`, `HOST=0.0.0.0`, `ACCOUNT_STORAGE=memory` e `ACCOUNT_COOKIE_SECURE=true`. `HOST=0.0.0.0` refere-se ao servidor **do Render**. Não é uma instrução para publicar o PC. `PORT`, `RENDER=true` e `RENDER_EXTERNAL_URL` são definidos pela plataforma; não copie a porta/endereço de localhost do `.env` pessoal.

Não é necessário preencher a origem manualmente: o backend lê e valida a URL HTTPS de `RENDER_EXTERNAL_URL`. `ALLOWED_ORIGINS` fica vazio para usar somente essa origem; só acrescente uma origem HTTPS exata se configurar outro domínio posteriormente. Headers `Host`, `X-Forwarded-Host`, `X-Forwarded-Proto` e `X-Forwarded-For` não viram permissões por conta própria.

Build e runtime usam o mesmo serviço: React compilado, HTTP e Socket.IO na mesma origem. Vite não roda no serviço público. Dependências de desenvolvimento são retiradas depois do build. Não use PM2/cluster/escalonamento com várias instâncias: salas e sessões desta versão são em memória.

## Dados temporários e limites

O Blueprint usa SQLite **em memória**, sem criar arquivo de cadastro. O perfil mostra um aviso explícito. Contas, fotos na conta, logins, salas, mãos, aprovações e gold são perdidos quando o processo reinicia. O perfil salvo apenas no navegador permanece naquele navegador. Jogar por apelido continua disponível. Não envie o banco usado no seu PC para a nuvem.

O plano gratuito pode hibernar após inatividade, demorar a iniciar e reiniciar o processo. Não faça deploy durante uma sessão de RPG. Há cotas gratuitas de horas, tráfego e builds; confira o painel. Escolha Free e não habilite serviços pagos automaticamente. Se não cadastrar forma de pagamento, o Render documenta suspensão/desativação de recursos ao esgotar certas cotas, em vez de cobrança adicional. Recursos gratuitos não garantem disponibilidade contínua.

Limites iniciais para um grupo pequeno: 100 conexões, 1.000 sessões e 25 salas, com limite de criação/eventos. Atrás do proxy, várias pessoas podem compartilhar o IP visto pelo servidor; não liberar confiança irrestrita em headers encaminhados para contornar isso. Limites operacionais não são autenticação nem proteção completa contra DoS.

## Verificar antes de convidar amigos

1. Confirme build e health check verdes; abra a URL HTTPS `onrender.com` informada pelo Render.
2. Crie uma sala, abra o convite em outro navegador e aprove o convidado.
3. Jogue 21 e Última Runa, incluindo um personagem controlado pelo mestre; confirme que espectadores não veem cartas privadas.
4. Verifique o aviso de cadastros temporários. Não use uma senha que já usa em outros serviços para um cadastro de teste.
5. Em **Manual Deploy**, atualize apenas entre sessões; as salas atuais são encerradas. Logs de erro não devem ser compartilhados com cookies/senhas/tokens.

Use a URL pública nos convites, sem localhost ou IP do PC. Com o serviço externo funcionando, não é preciso manter `npm run dev`, `npm start` ou um túnel no computador pessoal.

## Verificação local disponível

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run smoke:render
npm.cmd run test:e2e
npm.cmd run test:e2e:production
npm.cmd run audit:runtime
```

`smoke:render` usa o entrypoint de produção com variáveis do Render, mas escuta somente em loopback e não publica nada. Verifica HTTPS/cookies, origem, ausência de divulgação LAN, arquivos privados, ambos os jogos e perda de cadastro em reinício. Playwright também escuta somente em loopback. Os testes locais não substituem o primeiro deploy real, a CI remota ou a partida em aparelhos diferentes.

A correção de `ws` 8.23.0 é fixada por dependência/override na raiz; `engine.io` 6.6.13 e `socket.io-adapter` 2.5.9 usam a dependência corrigida. Os clientes de CLI são dependências explícitas da raiz. O lockfile preserva as demais versões anteriores. Não executar `npm audit fix --force` para rebaixar o Socket.IO e mudar sua API. Dependabot propõe atualizações sem fazer merge/deploy automático.

## Referências consultadas em 03/12/2026

- [Render Web Services](https://render.com/docs/web-services)
- [Blueprint YAML](https://render.com/docs/blueprint-spec)
- [Variáveis definidas pela plataforma](https://render.com/docs/environment-variables)
- [Limitações do plano gratuito](https://render.com/docs/free)
- [Conexão com GitHub](https://render.com/docs/git-provider)
- [WebSockets](https://render.com/docs/websocket)
- [Aviso e correção de ws](https://github.com/advisories/GHSA-37g9-w4hg-h9qr)
