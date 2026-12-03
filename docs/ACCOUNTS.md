# Perfis e cadastro opcionais

## Render gratuito - 03/12/2026

ACCOUNT_STORAGE=memory mantém o SQLite somente em memória, sem criar `.data`. A interface consulta `/api/account/storage` e avisa que contas, fotos e logins são temporários. Reiniciar o processo remove esses dados; o perfil salvo apenas no navegador permanece. No Render, cookies Secure são obrigatórios e a origem pública vem de RENDER_EXTERNAL_URL. O banco do PC não deve ser enviado para a nuvem. O funcionamento local com ACCOUNT_STORAGE=file continua disponível e segue a política abaixo. Guia em RENDER.md.

Extensão solicitada em 21/11/2026. A entrada por apelido continua sendo o caminho rápido para uma sessão de RPG. Não há obrigação de cadastrar, confirmar e-mail ou preencher foto antes de jogar.

## Uso

No botão Perfil, escolha salvar apenas neste navegador ou criar uma conta com identificador e senha. Identificador aceita 3–24 letras ASCII sem acentos, números e sublinhado, sem distinguir maiúsculas. Senha aceita 12–128 caracteres. Nome exibido na mesa é separado do identificador, com o limite de apelido já existente.

Cadastrar usa o nome e a foto do editor. Em outro aparelho no **mesmo servidor**, abra Perfil → Já tenho conta. Salvar perfil na conta atualiza nome/foto no servidor e no navegador. Não há atualização de membros já presentes: novo perfil vale nas próximas entradas, para evitar alterar a identidade apresentada no meio da partida.

Sair da conta revoga o login atual e remove o perfil local deste navegador. Excluir minha conta exige senha, apaga o cadastro e revoga todos os seus logins. A exclusão não altera mãos/pessoas/gold na partida atual nem apaga miniaturas já compartilhadas em salas, que permanecem em memória até reiniciar. O último apelido pode continuar preenchido, como no fluxo anônimo anterior.

**Sem recuperação por e-mail nesta versão.** Guarde identificador/senha. Provedor externo, redefinição de senha e hospedagem estão registrados como evolução futura. O cadastro é do servidor acessado, não uma conta central de todos os servidores Confraria Arcade.

## Separação da sessão de RPG

A conta recupera exclusivamente perfil/foto. O token de participante do jogo continua separado e por origem do navegador. Login não concede aprovação, papel de mestre/coanfitrião, controle de personagem ou cartas privadas. Não restaura uma mão abandonada. Salas, gold e partidas continuam em memória, com as políticas aprovadas de desistência e sucessão. Trocar o endereço de localhost para IP pode iniciar outra sessão de jogo, mesmo usando a mesma conta.

## Armazenamento

O entrypoint real cria `.data/accounts.sqlite` dentro de confrade-arcade, usando o SQLite integrado ao Node 24. Arquivos de banco/WAL/SHM são ignorados pelo Git; não ficam na pasta web e não são servidos por HTTP. Não é necessário instalar banco externo ou nova dependência npm. A fábrica usada por testes usa banco em memória por padrão; o teste de reabertura utiliza arquivo único em `.cache/qa/accounts`.

São guardados identificador, nome, miniatura JPEG, salt aleatório/hash de senha e sessões com expiração. Nunca se grava a senha original. A foto original é recortada/reencodada no navegador; apenas miniatura 96×96 limitada a 12.000 caracteres chega ao servidor. O perfil sem conta fica somente no armazenamento local do navegador; miniaturas usadas por membros ficam também no cache público da sala.

Para backup, **parar o servidor de forma normal antes de copiar a pasta `.data`** para armazenamento controlado pelo proprietário. Não enviar banco para Git/issue/chat. Restaurar essa pasta com servidor parado recupera cadastros e logins ainda válidos, sem recuperar partidas. A aplicação não cria backups externos automaticamente.

## Autenticação e limites

- scrypt assíncrono: N=32768, r=8, p=3, saída de 64 bytes, salt de 16 bytes aleatórios; comparação timingSafeEqual. No máximo duas derivações simultâneas por processo para limitar o custo.
- Cookie opaco de 256 bits, HttpOnly, SameSite=Strict, Path=/api/account, duração de sete dias; só o hash do token fica no banco. Até oito sessões por conta. Logout e exclusão revogam sessões no servidor.
- HTTP de conta não usa CORS aberto. Alterações exigem Origin autorizado, JSON estrito e corpo máximo de 16 KiB com prazo de leitura. Limites por IP (120 requisições/minuto; 20 autenticações/minuto; 40 alterações/minuto) e identificador (10 tentativas/minuto). Até 10.000 contas locais. Erros não ecoam senha/token/payload.
- Banco com consultas parametrizadas e chaves estrangeiras. Perfil/foto não participam da autorização do Socket.IO. Respostas de conta usam Cache-Control: no-store.
- No HTTP da LAN, o cookie funciona sem Secure. **Para uso fora de uma rede local confiável, servir por HTTPS e definir ACCOUNT_COOKIE_SECURE=true**, além da origem pública em ALLOWED_ORIGINS. Não houve publicação externa ou configuração automática de HTTPS/firewall. Não confiar em X-Forwarded-Proto vindo de qualquer cliente.

Referências técnicas consultadas: [SQLite no Node 24.16](https://nodejs.org/download/release/v24.16.0/docs/api/sqlite.html), [scrypt no Node](https://nodejs.org/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback), [armazenamento de senhas OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) e [sessões OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
