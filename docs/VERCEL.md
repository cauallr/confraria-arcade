# Confraria Arcade no Vercel Hobby

Esta branch publica o site, a API e o multiplayer no projeto pessoal do Ricardo, usando a CLI do Vercel e um banco Upstash Redis. O Redis guarda contas, salas e sessões para que o navegador possa reconectar quando a Function atingir o limite de cinco minutos.

## Primeiro deploy

1. No GitHub, baixe o ZIP da branch vercel-hobby ou clone o código com o comando abaixo. No Vercel, faça login na conta do Ricardo e escolha o projeto no escopo pessoal ao rodar o comando de vínculo. O deploy pela CLI lê a pasta local.

   ~~~sh
   git clone --branch vercel-hobby https://github.com/cauallr/confraria-arcade.git
   cd confraria-arcade
   npx vercel login
   npx vercel link
   ~~~

2. No projeto do Vercel, conecte o Upstash Redis pelo Marketplace ao ambiente Production. A integração fornece UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN ou os nomes equivalentes KV_REST_API_URL e KV_REST_API_TOKEN.
3. Em Settings → Environment Variables, defina ARCADE_REDIS_NAMESPACE como confraria-arcade e cadastre CRON_SECRET como Secret com um valor aleatório de 32 ou mais caracteres. Habilite as variáveis de sistema do Vercel. Se houver domínio próprio, coloque a origem HTTPS exata em ARCADE_ORIGINS. Separe várias origens por vírgula.
4. Abra a pasta do projeto e rode o comando de produção.

   ~~~sh
   npx vercel deploy --prod
   ~~~

5. Na URL do Vercel, teste /api/health, cadastro e login, convite para sala e uma partida com duas pessoas. Mantenha uma partida aberta por mais de cinco minutos para testar a reconexão após o limite da Function. Só encerre o serviço do Render depois de validar o novo endereço.

## Atualizações

O deploy pela CLI publica a versão da pasta local. A cada atualização, traga a versão da branch vercel-hobby e rode novamente o comando de produção.

O cron legado é diário, na janela das 08h UTC. Com jogadores conectados, as instâncias processam os prazos em tempo real. Sem nenhum jogador conectado, prazos pendentes são processados no próximo acesso ao multiplayer ou na execução diária.

Cadastros e partidas do serviço Render configurado com armazenamento em memória não são copiados para o Redis. O novo banco começa vazio.
