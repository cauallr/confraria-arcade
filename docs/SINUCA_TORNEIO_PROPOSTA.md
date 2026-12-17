# Torneio de Sinuca na sala

## Primeira versão local

Em **Jogo e regras → Modalidade da Sinuca**, escolha a quantidade de participantes. Em **Mesa e apostas**, escolha sorteio ou ordem manual e confirme as alterações. Na ordem manual, cada par consecutivo forma uma dupla. O mestre controla os NPCs por turno e pode mudar de mesa pelo seletor.

| Participantes | Primeira fase | Decisão |
| --- | --- | --- |
| 6 | Triangular direto | Maior número de vitórias |
| 8 | Duas semifinais | Final única |
| 10 | Duas mesas e vaga direta para a quinta dupla | Triangular |
| 12 | Três mesas simultâneas | Triangular |

As partidas de um triangular ocorrem em sequência. Em empate de vitórias, vence quem cometeu menos faltas no triangular. Persistindo o empate, o título e o prêmio são compartilhados. Uma falta que encerra a partida com a bola 8 já implica derrota e não soma falta adicional para esse critério.

Cada pessoa paga uma única entrada, se ativada. O encerramento manual durante a disputa devolve as entradas aos participantes ainda na sala. Uma saída ou ausência por 30 segundos elimina a dupla. A pausa é geral. O seletor exibe uma mesa por vez. As três miniaturas simultâneas continuam como proposta.

## Avaliação original

## Formato recomendado

Com 12 pessoas, formar seis duplas e três mesas simultâneas de quatro. Uma chave de eliminação simples com três vencedores exige uma folga na semifinal. Para evitar essa vantagem, a primeira fase pode classificar as três vencedoras para um triangular final, com um confronto por vez. Todas jogam duas vezes na final. Em empate de vitórias, usar menor número total de faltas na final e anunciar antes da partida como será resolvido um novo empate.

Uma alternativa é usar dois grupos de três duplas. Cada grupo joga três confrontos e classifica uma dupla para a final. Isso garante ao menos dois jogos por dupla, mas só mantém duas mesas em atividade ao mesmo tempo.

## Estado e sincronização

- Ampliar o limite de lugares para 12 apenas no torneio. Revisar os limites dos contratos de sala, da seleção de participantes, das preferências e dos convites antes de liberar a opção.
- Manter no servidor um registro do torneio com equipes, fase, classificação e até três partidas independentes. Cada mesa mantém seu identificador, revisão, vez, bolas, tacada e relógio.
- Enviar comandos com identificadores de torneio e mesa. Conferir equipe, vez e revisão antes de simular. Separar pausa da mesa e pausa geral. Reconectar pelo identificador do participante e restaurar a mesa em andamento.
- Cobrar a entrada uma vez no início, guardar o pote no torneio e liquidar uma vez na final. Definir antes do lançamento as regras de abandono e devolução. A hospedagem atual perde esse estado em reinícios.

## Exibição e custo

No celular em paisagem, iniciar com a própria mesa em tela cheia. Oferecer uma visão de três mesas empilhadas, com a própria no meio e as outras em miniaturas sem controles. Para espectadores, permitir escolher a central. No desktop, oferecer o mesmo seletor. A visão tripla diminui a área de mira e aumenta o custo de desenho.

Transmitir a tacada e o estado final calculados no servidor. Usar a simulação compartilhada para reproduzir a animação na mesa ativa. Nas miniaturas, reduzir a frequência de desenho e parar de desenhar as mesas ocultas. Antes de liberar, medir latência durante três tacadas simultâneas, consumo de CPU, tráfego e desempenho em celular físico. Se a simulação bloquear os eventos da sala, separar o cálculo em workers.
