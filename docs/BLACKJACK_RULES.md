# 21 — regras efetivas das Entregas 4 e 5
## Visibilidade e revelação configuráveis - 07/12/2026

No 21, o anfitrião escolhe cartas escondidas, somente as duas primeiras de cada mão (incluindo mãos divididas) ou todas abertas. No modo de duas cartas, compras posteriores ficam ocultas para os demais, inclusive espectadores; total real e indicador de blackjack da mão parcial não são enviados. O controlador continua recebendo sua mão completa. A banca conserva sua revelação na própria vez.

Uma configuração independente define a revelação final: nunca (padrão), ao fim de cada rodada ou somente ao encerrar a partida. A última opção revela as mãos da última rodada, sem histórico de cartas das rodadas anteriores. O resumo mostra todas as mãos dessa rodada e seus resultados individuais, inclusive divisões; pode ser fechado/reaberto. Rodada cancelada mostra Sem resultado. Encerramento manual também conta como final de partida. A configuração é congelada ao iniciar e não concede controle adicional. Padrões anteriores permanecem escondido/sem revelação. Esta revisão prevalece sobre descrições antigas que mantinham cartas privadas mesmo ao final.


## Revisão vigente de 07/12/2026

O lobby mostra explicitamente **Entre jogadores · sem banca** e **Contra a banca**. Configurações restantes continuam em Jogo e regras. Contra a banca alterna uma ação por jogador seguindo os assentos, depois uma ação da banca, retornando ao primeiro jogador ainda ativo. Com uma pessoa: jogador → banca → jogador. A banca automática compra somente uma carta por volta enquanto houver jogadores ativos. A banca manual revela na sua primeira vez; comprar ou parar devolve a vez aos jogadores. Ao atingir 17 ou estourar, a banca sai da sequência; jogadores ainda ativos concluem suas mãos. Quando só a banca resta, ela conclui pela regra de 17. Pontuação e pagamentos permanecem iguais.

No competitivo, cada ação (pedir, parar, dobrar ou dividir) passa a vez ao próximo participante ainda elegível, em círculo. Quem chegou a 21, parou, estourou ou desistiu não compra novamente. Mãos divididas ficam no mesmo assento; a segunda é jogada após fechar a primeira. Prazo reinicia em cada nova vez em ambas as modalidades, inclusive ao voltar da banca. Revelar a banca manual não renova o prazo da mesma vez.

**Como vencer a rodada**, configurável e aprovada pelo dono do produto:

- **Mais perto de 21, sem passar**: melhor mão válida vence; blackjack inicial mantém prioridade. Empate da melhor mão continua empate.
- **Somente quem fizer 21**: todos terminam; só total 21 pode vencer. Havendo vários participantes com 21, empatam, sem prioridade pela quantidade de cartas. Sem nenhum 21, mãos válidas empatam; estouros e desistências continuam perdendo. Pontos/retorno de gold seguem vitória/empate/derrota existentes.

**Visibilidade das cartas**, congelada ao iniciar: escondidas mantém a projeção privada; abertas compartilha as cartas de todos os participantes com jogadores **e espectadores**, sem compartilhar autorização de controle. A carta oculta da banca não é aberta por essa opção. Não há encerramento imediato ao primeiro 21. Esta seção prevalece sobre trechos históricos abaixo que exigiam sempre cartas escondidas.

E5 autorizada em 20/11/2026. O usuário aprovou as propostas de competitivo/pontos e controle/temporizador, pediu personalização no lobby e determinou informar gold por personagem de RPG, com opção de jogar sem apostar. Histórico em E5_RULES_PROPOSAL.md. As regras abaixo prevalecem sobre a proposta original de saldo automático igual.

## Caminho simples

O preset **Livre, sem apostas** mantém o Blackjack E4: pedir, parar, banca automática e novas rodadas livres. Não exige gold, pontos nem conhecimento de configurações avançadas. **Por pontos** também não aposta gold. **Gold dos personagens** exige valores informados pelo anfitrião, sem saldo automático. **Competitivo por pontos** remove a banca e compara os participantes. Todas as opções são configuradas no lobby; convidados apenas consultam.

## Baralho e privacidade

- 52 cartas por rodada, sem reposição, Fisher–Yates e RNG criptográfico no servidor. Cada nova rodada embaralha um baralho novo. Ás vale 1/11; figuras 10. Nenhum cliente escolhe cartas.
- Blackjack inicial tem duas cartas e total 21; chega a 21 com compra fecha a mão sem bônus natural. Estourar perde. Ações/revisões/identidade são validadas no servidor.
- Humanos nunca recebem cartas de outros humanos, mesmo no resultado. Host só vê suas mãos e as dos personagens que controla. Espectadores não recebem nenhuma mão privada. Placar, saldos, resultados e quantidades de cartas são públicos.
- Até 10 participantes ativos incluindo NPCs; contra banca permite 1, competitivo exige 2. A sala tem até 20 pessoas conectadas/registradas, além dos NPCs que não são conexões.

## Contra a banca e competitivo

- Banca compra até 16 e para em qualquer 17, inclusive Ás+6. Não há opção de comprar em 17. Blackjack da banca resolve a rodada; outro natural empata. Natural vence 21 não natural. Fora disso, maior total válido vence a banca; totais iguais empatam. Se todos estouram/desistem, não precisa comprar.
- Competitivo não distribui cartas para banca. Melhor mão até 21 vence; natural tem prioridade. Se mais de um participante compartilha a melhor mão, essas mãos empatam; demais perdem. Duas melhores mãos do mesmo participante não empatam entre si. Se todos estouram/desistem, todos perdem.
- Banca manual: host revela na vez dela, compra abaixo de 17 e finaliza ao atingir 17 ou mais, ou quando não restam contendores. Não escolhe cartas nem vê a carta oculta antes da vez. Prazo pode executar a regra automaticamente. Blackjack inicial resolve imediatamente como no automático.

## Configurações no lobby

- Livre, pontos ou gold. Pontos por vitória 0–100 (padrão 2), blackjack vencedor 0–100 (3), empate 0–100 (1); derrota zero. Valores personalizáveis pelo anfitrião.
- Encerramento manual, 1–50 rodadas (padrão 5) ou eliminação. Eliminação requer pontos/gold. Vidas de 1–20 (padrão 3), no modo pontos. Só perde uma vida quando todas as suas mãos perderem naquela rodada.
- Dobrar e dividir independentes, desligados por padrão. Banca automática/manual só na modalidade contra banca. Temporizador desligado ou entre 15–300 segundos; padrão desligado.
- Configuração e participantes congelados ao iniciar a partida. Aprovação durante a partida permite entrar na próxima partida, sem inserir mão silenciosamente. NPCs são criados/removidos no lobby; não há IA.

## Gold dos personagens

- Host informa o gold que cada humano/NPC já tem (inteiro de 0–1.000.000.000 na entrada manual). Não há distribuição automática, compra, saque, transferência, dinheiro real ou conversão.
- Valor por mão fixo para todos, configurável em números pares entre 2–10.000 gold, padrão 20. Debita antes de distribuir. O valor par permite prêmio exato de blackjack sem arredondamentos.
- Empate devolve o comprometido. Vitória comum devolve e dá prêmio de 1:1. Blackjack vencedor devolve e dá prêmio 3:2. Ex.: entrada 20: empate devolve 20; vitória devolve 40; blackjack devolve 50.
- Competitivo usa esses mesmos pagamentos por uma reserva fictícia, sem pote compartilhado ou transferência entre jogadores. Empatados na melhor mão recebem devolução.
- Nunca permitir saldo negativo. Sem saldo para a próxima entrada, personagem não joga as próximas rodadas e não recebe reposição automática. Em eliminação, é eliminado. Outros modos encerram se faltar o mínimo da modalidade.
- Saldo continua entre rodadas; ao voltar ao lobby, os valores finais ficam na configuração daquela sala para iniciar outra partida. Não há persistência após reiniciar o servidor. Placar mostra gold inicial e final; classificação usa saldo final, não lucro percentual. A ficha externa de RPG é atualizada pelo usuário.

## Dobrar e dividir

- Dobrar: somente duas cartas, uma carta adicional e parada automática; duplica valor comprometido ou pontos da mão. Exige saldo adicional no modo gold. Permitido depois da divisão, exceto ases divididos.
- Dividir: duas cartas de mesmo número/letra, como 8+8 ou K+K; K+Q não é par. Máximo duas mãos, sem nova divisão; segunda mão exige outro valor igual no modo gold. Resolve esquerda antes da direita, sem ocupar vaga extra.
- Cada mão recebe uma carta. Ases divididos recebem apenas essa carta e param. 21 após divisão não é blackjack natural e não paga seu bônus. Não há seguro.

## Partida e encerramento

- Cada rodada liquida uma única vez: resultados/pontos/gold não são reaplicados por repetição de comando. Rodadas canceladas não contam no limite nem tiram vida/pontos.
- Quantidade de rodadas: termina quando atingir o limite. Maior placar/saldo vence, empatados compartilham vitória. Livre não atribui campeão por saldo/pontos.
- Eliminação: termina com até um elegível quando havia mais de um inicialmente; com um contra banca, até zero. Sobrevivente vence; se nenhum sobreviver, não há vencedor. Pode terminar antes por falta do mínimo necessário à modalidade.
- Encerramento manual exige confirmação. Cancela a rodada incompleta, devolve comprometidos e conserva apenas resultados concluídos. A sala/código/membros continuam. Básico sem placar retorna direto ao lobby ao encerrar.
- Se acabarem as 52 cartas, cancela e reembolsa a rodada toda; não cria cartas/repetições, não conta rodada/pontos/vida. Host pode iniciar outra rodada com baralho novo.

## Turno, queda e controle

- Prazo por mão/vez vem do servidor; pedir não renova. Passar a outra mão/jogador ou à banca inicia novo prazo. Ao vencer, para a mão; na banca manual executa a regra até concluir.
- Host pode forçar parar a vez atual, sem escolher cartas ou acessar segredos. Ação que chega após o prazo recebe o estado atualizado e não compra outra carta.
- Saída/desconexão humana desiste das mãos correntes e perde os valores comprometidos; em pontos por eliminação pode perder uma vida. Não recupera mão/saldo inicial ao reconectar. Se a função não tiver sido transferida, host retoma NPCs ao retornar, sem restaurar sua mão desistida. Em sucessão/transferência, o novo host recebe os NPCs e o anterior perde acesso às suas cartas. Troca de aba ainda conectada só transfere a conexão ativa.
- Retorno exige aprovação para futura partida; não reintroduz participante no roster congelado. NPCs continuam manuais e ocupando vagas. Sem controlador e sem prazo, ações aguardam retorno ou sucessão. E7 marca ausência em 30 s e transfere host em 60 s conforme PRD. Desativar/expulsar aplica a desistência acima; reaprovação não restaura mão. Troca de jogo confirmada cancela/reembolsa somente rodada incompleta, conserva saldos liquidados e retorna ao lobby da mesma sala.
