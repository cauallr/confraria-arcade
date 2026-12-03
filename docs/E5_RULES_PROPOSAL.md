# Entrega 5 — regras propostas e aprovação recebida

Status: APROVAÇÃO RECEBIDA em 20/11/2026. O usuário aceitou competitivo/pontuação, pedindo personalização pelo anfitrião; aprovou controle/temporizador/encerramento; substituiu saldo igual automático por gold informado individualmente para cada personagem de RPG e reforçou a possibilidade de jogar sem apostar. Também explicou não conhecer muito Blackjack, motivando presets e explicações simples. BLACKJACK_RULES.md registra as regras efetivas, incluindo essa correção. O texto abaixo preserva a proposta original, cujos valores fixos foram ampliados em configurações conforme a autorização de personalização.

## 1. Modalidades e pontos

- Contra a banca: manter o Blackjack aprovado, com banca automática parando em qualquer 17; 1–10 participantes.
- Competitivo: 2–10 participantes, sem banca; vence a melhor mão válida até 21. Blackjack inicial tem prioridade sobre 21 com mais cartas. Empatados na melhor mão recebem empate; demais mãos perdem. Se todos estouram/desistem, todos perdem. Cartas humanas continuam privadas mesmo no resultado.
- Pontos por mão: vitória comum +2, blackjack vencedor +3, empate +1, derrota +0. Dobrar multiplica por dois os pontos dessa mão. Dividir permite pontuar as duas mãos separadamente; 21 depois de dividir não é blackjack inicial.
- Fim por rodadas: quantidade configurável de 1–50, padrão 5. Maior placar/saldo vence; empate final tem vencedores compartilhados, sem rodada extra automática.
- Eliminação em pontos: três vidas por participante. Perde uma vida na rodada em que todas as suas mãos perderem, incluindo desistência. Elimina ao chegar a zero. Com dois ou mais participantes iniciais termina ao restar no máximo um; com um contra banca, termina ao perder todas as vidas. Maior placar desempata colocação, sem desempate secreto.

## 2. Moedas exclusivamente fictícias

- SUBSTITUÍDO pelo usuário: informar gold de cada personagem, sem distribuir saldo automático. Gold é opcional; livre/pontos não apostam. Valores finais são conservados na sala para a próxima configuração, sem persistência em disco. Sem compra, saque, transferência, conversão ou valor real.
- Valor fixo por mão, escolhido pelo anfitrião entre 10, 20, 50 ou 100 moedas (padrão 20), dentro do saldo inicial. Esse limite aplica-se a humanos e NPCs. Não há etapa de leilão/aposta individual antes da distribuição.
- Entrada da mão desconta o valor; empate devolve; vitória comum devolve o valor e mais o mesmo valor como prêmio; blackjack vencedor devolve e paga prêmio de 1,5 vez o valor. Valores disponíveis são pares, evitando arredondamentos.
- Competitivo usa os mesmos pagamentos por uma reserva virtual do jogo, sem retirar moedas de um jogador para pagar outro. Empate na melhor mão devolve os valores dos empatados; demais perdem o valor da mão. Não há pote compartilhado.
- Dobrar exige saldo para outro valor igual; dividir exige saldo para a segunda mão; nunca permitir saldo negativo.
- Sem saldo para a próxima entrada, participante fica fora das rodadas seguintes, sem reposição automática. No modo eliminação, é eliminado; nos outros modos, aguarda o encerramento com o placar preservado. Partida encerra se não houver participantes suficientes para a modalidade.

## 3. Dobrar e dividir, opcionais

- Podem ser habilitados separadamente pelo anfitrião. Padrão básico: ambos desligados.
- Dobrar: somente com duas cartas, uma carta adicional e encerramento automático da mão; duplica seu valor/pontuação. Permitido depois de dividir, exceto na divisão de ases.
- Dividir: somente duas cartas de mesmo número/letra (ex.: 8+8 ou K+K; K+Q não). Máximo duas mãos por participante; sem nova divisão. Resolve primeiro a mão da esquerda e depois a da direita, sem consumir vaga extra na mesa.
- Cada mão separada recebe uma carta. Ases divididos recebem somente essa carta e param automaticamente. Um 21 após divisão é comum, sem bônus de blackjack inicial. Sem seguro nem outras ações não especificadas.

## 4. Banca manual e NPCs

- Banca manual existe somente na modalidade contra banca. O anfitrião executa os passos da banca: revelar na vez dela, comprar enquanto abaixo de 17 e finalizar ao atingir 17 ou mais. Não escolhe cartas, não muda o baralho e não compra além da regra aprovada.
- Carta oculta da banca só fica visível quando chega a vez dela ou quando a rodada já pode terminar. O anfitrião não recebe antecipadamente esse segredo nem cartas de humanos adversários.
- NPC significa personagem controlado manualmente pelo anfitrião, sem inteligência artificial. Criar/remover somente no lobby, escolher nomes e incluí-los na lista de jogadores.
- Cada NPC ocupa uma das 10 vagas, como um humano. Anfitrião pode jogar sua mão e trocar a mão exibida para um NPC sob seu controle, mas só agir quando aquele personagem tiver a vez. Espectadores e convidados não recebem cartas de NPCs.

## 5. Temporizador e intervenção

- Temporizador opcional: desligado (padrão), 15, 30 ou 60 segundos por mão/vez. Prazo é definido no servidor e reinicia ao passar para outra mão/participante; pedir carta não reinicia o prazo.
- Prazo vencido: parar a mão, mantendo as cartas e resolvendo normalmente. Pular turno pelo anfitrião faz o mesmo; não escolhe cartas nem confisca saldo.
- Na banca manual, prazo vencido executa automaticamente a regra normal da banca até terminar, sem mudar o baralho.
- Tempo continua durante quedas. Saída/desconexão humana conserva a desistência já aprovada: perde as mãos da rodada e os valores comprometidos; no modo vidas perde uma vida. Retorno exige aprovação para futura partida, sem recuperar a mão ou reinicializar saldo.
- Se o anfitrião desconectar, NPCs/banca manual dependem do prazo quando habilitado; sem temporizador aguardam seu retorno. Sucessão e remoção administrativa de pessoas permanecem E7.

## 6. Partida, encerramento e configurações

- Uma partida contém as rodadas, placar e participantes congelados no início; não reinicializa saldos a cada rodada. Novos aprovados entram na próxima partida. NPCs continuam contando no limite de vagas.
- Encerrar manualmente exige confirmação: cancela a rodada incompleta, devolve seus valores comprometidos e preserva apenas resultados de rodadas concluídas. Pode encerrar mesmo quando configurado outro critério; não encerra a sala.
- Durante partida ativa não mudar regras, vagas ou participantes silenciosamente. Voltar ao lobby exige encerramento explícito se a partida ainda não terminou.
- Presets: Básico (mesma experiência E4, sem placar); Pontos (contra banca, 5 rodadas); Moedas (contra banca, 1.000/20, 5 rodadas); Competitivo (pontos, 5 rodadas). Avançado permite as combinações documentadas acima; banca manual só contra banca. Preset básico não permite eliminação/dobrar/dividir e continua com novas rodadas livres.
- Baralho mantém 52 cartas com embaralhamento novo por rodada. Se acabar, cancelar somente aquela rodada, devolver todos os valores comprometidos e não contar vida/ponto/rodada concluída; informar o motivo. Não repetir carta nem criar carta silenciosamente.
- Preferências persistidas do anfitrião, sucessão, expulsão e segundo jogo continuam em E7/E6, sem antecipação.

## Aceite técnico após aprovação

Cobrir determinismo, saldos/pagamentos, duas mãos, elegibilidade e encerramentos; autorização por sessão/controlador; NPCs ocupando vagas; banca sem segredos humanos; vencimento de prazo e corrida com comandos; E2E de ambos os modos, host com mão própria e NPCs, desktop/paisagem e produção. Preservar as regressões E1–E4. Não marcar E5 concluída com tarefas BA pendentes.
