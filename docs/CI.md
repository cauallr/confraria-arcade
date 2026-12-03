# CI e produção — Confraria Arcade

O workflow .github/workflows/ci.yml reage a push e pull_request, com Node 24 em ubuntu-latest e windows-latest. Permissões somente contents:read; credenciais de checkout não persistem. Não usa pull_request_target. Execuções antigas da mesma referência são canceladas.

Passos: npm ci; Chromium com dependências de sistema no Linux; npm run check (lint, tipos, Vitest, build, E2E desenvolvimento/produção); smoke do entrypoint real de produção; auditoria de execução e carga curta 10/50 no Linux. Relatórios de navegador/carga são guardados por sete dias. O benchmark completo de 1.000 conexões permanece comando local, evitando tomar números de um runner compartilhado como capacidade de produção.

Actions foram consultadas nas fontes oficiais e fixadas por SHA completo, resolvido em 21/11/2026:

| Action | Referência | SHA |
| --- | --- | --- |
| checkout | v7.0.1 | 3d3c42e5aac5ba805825da76410c181273ba90b1 |
| setup-node | v7 | 949feb2413d6458794dcd2491c4babbbce0c15c1 |
| upload-artifact | v7 | cf430e030ddbb5b0abf93d22962f4752f3646cd9 |

Referências: [checkout oficial](https://github.com/actions/checkout), [setup-node oficial](https://github.com/actions/setup-node), [upload-artifact oficial](https://github.com/actions/upload-artifact). Rever SHA e changelog ao atualizar; não usar branches mutáveis.

## Verificação local equivalente

A partir de confrade-arcade:

~~~sh
npm ci
npm run test:browsers
npm run check
npm run smoke:production
npm run audit:runtime
npm run test:load -- --stages=10,50 --iterations=2
~~~

No Linux limpo, npm run test:browsers:ci também instala bibliotecas do Chromium e pode exigir permissões do sistema. No Windows, usar test:browsers. O teste smoke cria um processo próprio em porta livre de loopback, verifica HTML/bundle/CSP, Socket.IO com Origin e uma rodada de 21, e o encerra. Não reutiliza nem encerra a mesa do usuário.

O servidor usa TypeScript nativo no desenvolvimento; erasableSyntaxOnly na configuração do backend impede sintaxe que o Node não consegue apagar. Produção executa o JavaScript compilado. HOST restrito a loopback não anuncia endereços LAN que não atende.

## Limite de evidência remota

Não existe remoto GitHub autorizado nesta conversa. Workflow preparado e comandos executados localmente não equivalem a execução em runners GitHub, nem comprovam Linux neste computador Windows. Criar repositório privado, commit/push e observar a CI remota dependem da autorização separada de F-01. Não inserir token em arquivos/configurações para contornar essa pendência.

O smoke final verifica também registro/login/logout/exclusão de uma conta de QA no entrypoint real e remove seu próprio cadastro. O banco .data é ignorado e não integra artefatos; testes de integração/E2E usam fábrica isolada em memória, com um teste de persistência em .cache/qa.
