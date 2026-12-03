# Carga progressiva — Confraria Arcade

Execução local em 21/11/2026. AMD Ryzen 5 3600 6-Core Processor; win32 10.0.19045; Node v24.16.0. Servidor compilado em processo separado do gerador, ambos no mesmo computador.

Comandos, na raiz de confrade-arcade:

```sh
npm run build
npm run test:load
# Execução curta, também usada na CI:
npm run test:load -- --stages=10,50 --iterations=2
```

Seis estágios independentes. WebSocket real, até 20 pessoas por sala, 10 jogadores e demais espectadores. Salas alternam 21/Runa; cinco iterações de ping e jogadas de clientes autorizados. O teste verifica isolamento entre salas e ausência de mãos privadas para espectadores. Cada servidor/cliente próprio é encerrado no fim; o servidor de desenvolvimento não é usado nem encerrado pelo benchmark.

| Conexões | Salas | Ping p95 (ms) | Ação p95 (ms) | Pico RSS servidor (MB) | Event loop p95 / máximo (ms) | Erros de protocolo |
| --- | --- | --- | --- | --- | --- | --- |
| 10 | 1 | 1.88 | 2.17 | 71 | 17.68 / 17.68 | 0 |
| 50 | 3 | 7.17 | 9.75 | 77 | 22 / 23.31 | 0 |
| 100 | 5 | 9.59 | 14.88 | 80 | 21.5 / 31.51 | 0 |
| 200 | 10 | 16.67 | 26.62 | 98 | 27.77 / 30.49 | 0 |
| 500 | 25 | 44.37 | 60.26 | 108 | 21.63 / 67.63 | 0 |
| 1000 | 50 | 51.57 | 115.36 | 152 | 22.35 / 120.32 | 0 |

No estágio de 1.000 conexões: 5.000 pings, 245 ações; aproximadamente 4.848 requisições/s durante as sondagens. Todos os estágios terminaram sem erros. Contagem menor que 250 ações ocorre quando uma rodada de 21 já acabou antes da quinta iteração.

O alvo de 200 ms ficou atendido para o p95 de acknowledgements neste cenário. Isso mede resposta do servidor/cliente sintético; não mede renderização de 1.000 navegadores, Wi-Fi, internet nem sessão prolongada. O gerador compartilha CPU/rede com o servidor, embora em processos separados. Não é garantia operacional de 1.000 usuários reais.

## Diagnóstico e limites

O throughput observado se aproxima de um platô entre 500 e 1.000 conexões, enquanto o p95 das ações cresce de 60,26 para 115,36 ms. Isso sugere pressão do processo único e do trabalho de publicação/serialização; a causa exata requer perfil de CPU antes de otimizações adicionais. O publish foi limitado aos sockets da própria sala, evitando percorrer todas as conexões em cada jogada. O máximo observado de atraso do event loop foi 120,32 ms no último estágio.

Os tetos de conexões/criações/eventos por IP são ampliados SOMENTE na fábrica do servidor de carga, pois o gerador inteiro vem de um IP de loopback. Autorização, esquemas, privacidade, revisões, limite de 20 membros, roster de 10 e limites de comandos por sessão continuam ativos. Os limites padrão de produção não são modificados.

O relatório JSON reproduzível fica em .cache/qa/e8-load-report.json (ignorado pelo Git). Rodar novamente substitui esse relatório; esta tabela registra a amostra acima. Recomenda-se repetir no computador que hospedará a mesa e aumentar duração/distribuição em máquinas separadas antes de prometer capacidade pública.

## Repetição final após perfil/cadastro e controles integrados

Em 2026-11-21T19:21:19.324Z, repetidos os seis estágios no servidor compilado final: todos sem erros. O cenário continua sendo partidas/pings e privacidade de espectadores, sem incluir tempestade de logins ou download de fotos. Cadastro possui testes e limites próprios; esta amostra não mede capacidade de autenticação.

| Conexões | Salas | Ping p95 (ms) | Ação p95 (ms) | Pico RSS (MB) | Event loop p95 / máximo (ms) | Erros |
| --- | --- | --- | --- | --- | --- | --- |
| 10 | 1 | 1.52 | 1.6 | 81 | 13.84 / 13.84 | 0 |
| 50 | 3 | 3.28 | 5.64 | 87 | 16.05 / 16.14 | 0 |
| 100 | 5 | 5.96 | 9.48 | 101 | 18.3 / 20.81 | 0 |
| 200 | 10 | 8.83 | 18.68 | 108 | 20.2 / 20.45 | 0 |
| 500 | 25 | 18.86 | 36.75 | 120 | 25.07 / 44.17 | 0 |
| 1000 | 50 | 29.53 | 66.14 | 157 | 22.09 / 54.79 | 0 |

Última etapa: 5000 pings e 245 ações, aproximadamente 8123 requisições/s nas sondagens. Diferenças para a primeira amostra não demonstram ganho causal de desempenho; carga do computador e variação de amostra também interferem. Mantêm-se as ressalvas de loopback, um computador e execução curta. A primeira amostra foi preservada localmente em .cache/qa/e8-load-baseline.json; relatório corrente em e8-load-report.json.
