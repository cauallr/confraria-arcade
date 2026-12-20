# Deploy automático no Vercel Hobby

O GitHub Actions publica a revisão da branch main no projeto pessoal do Ricardo usando a CLI. O build roda no Vercel com a configuração de 300 segundos por Function e com o cron diário. As variáveis e credenciais da aplicação ficam no Vercel.

## Configuração inicial

1. Ricardo cria ou vincula seu projeto pessoal pelo comando npx vercel link e configura o Upstash Redis e as variáveis de produção conforme o [guia do Vercel Hobby](https://github.com/cauallr/confraria-arcade/blob/vercel-hobby/docs/VERCEL.md). Use o projeto sem conexão Git direta.
2. No arquivo local .vercel/project.json, Ricardo encontra orgId e projectId. Em Settings → Secrets and variables → Actions → Variables, cadastre os valores como VERCEL_HOBBY_ORG_ID e VERCEL_HOBBY_PROJECT_ID.
3. Em [Account Tokens](https://vercel.com/account/tokens), Ricardo cria um token com escopo apenas no projeto do Arcade. Salve-o diretamente em Settings → Secrets and variables → Actions → Secrets como VERCEL_HOBBY_TOKEN. O workflow passa o token à CLI somente na etapa de publicação.
4. Com este workflow na main, abra Actions → Deploy Vercel Hobby → Run workflow para testar a ligação pela primeira vez. Depois, cada push na main dispara o deploy de produção. O workflow ignora a publicação enquanto os IDs do projeto e da conta estiverem ausentes.

Depois do deploy, abra /api/health e teste a reconexão em uma partida com duas pessoas. O Render pode ser desligado depois que o endereço no Vercel estiver validado.

[Deploy por CI externo](https://vercel.com/docs/git/external-pipelines) · [Tokens de acesso do Vercel](https://vercel.com/docs/accounts/access-tokens)
