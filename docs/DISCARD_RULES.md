# Última Runa — regras da Entrega 6

## Correções visuais e de interação - 07/12/2026

Os assentos seguem a ordem circular do roster, rotacionada pela perspectiva da pessoa que vê a mesa. Sentido horário percorre os assentos na sequência; Retorno inverte o percurso sem reposicionar jogadores. Detalhes mostra números dos assentos e destaca a vez atual. Assento ativo aumenta e brilha em todas as telas.

Última carta gera letreiro imediato com nome, sem aguardar distribuições ou outros efeitos. Com movimento reduzido, o aviso permanece visível sem deslocamento. Coringas no topo e durante o descarte assumem a cor escolhida. O evento público registra essa escolha, sem incluir cartas ocultas. O motor mantém color=null na identidade do coringa e usa a cor ativa para validar a próxima ação.

Escolha de cor é vinculada a jogador, rodada, turno e revisão; troca de mão, desconexão ou turno/revisão diferente invalida o seletor. Resposta recusada não deve simular um descarte confirmado. Revisão posterior de 07/12: +4 pode ser jogado na própria vez mesmo com carta da cor ativa, respeitando as opções de acúmulo. Após a compra normal, qualquer carta válida da mão pode ser jogada ou o jogador pode passar. Todas as demais regras abaixo permanecem.

Autorização e aprovação recebidas em 21/11/2026. O usuário aprovou regras e opções no lobby, campeonato, controle manual de NPCs, prazo/pulo com compra e passe, e unificação do card UNO no jogo autoral Última Runa. Após E6 validada tecnicamente, ele fica Disponível; Aposta de cavalo, Ludo, Poker, Bingo e Quebra-cabeça seguem apenas Em breve. Não implementar esses outros jogos nem iniciar E7.

## Partida

- De 2 a 10 participantes ativos, incluindo personagens manuais do anfitrião. Sete cartas por pessoa. A primeira carta de descarte é numérica, sem efeito inicial. Turnos seguem o roster; próxima rodada alterna quem começa.
- Baralho de 108 cartas, arte/nome próprios: quatro cores (Brasa/vermelho, Maré/azul, Musgo/verde, Ametista/roxo). Cada cor tem um zero, dois de cada 1–9, dois Saltos, dois Retornos e dois +2. Quatro coringas e quatro +4. Cartas têm IDs únicos, sem confiar em cartas enviadas pelo cliente.
- Jogar por cor, número ou símbolo; coringa escolhe cor. +4 pode ser jogado na própria vez independentemente das outras cartas da mão, sem desafio; acúmulo segue a configuração da sala.
- Compra normal de uma carta: pode jogar qualquer carta válida da mão, inclusive uma anterior à compra, ou passar. Comprar não encerra a vez quando existe uma jogada válida na mão. Sem nenhuma carta válida após a compra, passa automaticamente. Compra voluntária é permitida por padrão; anfitrião pode restringir a compra quando já houver jogada. Não comprar repetidamente no mesmo turno.
- Salto pula o próximo. Retorno muda direção; com duas pessoas, também pula o adversário, devolvendo a vez a quem jogou.
- Compra +2/+4 sem empilhamento faz o próximo comprar e perder a vez. Com empilhamento, o próximo pode responder com compra do tipo permitido ou comprar todo o débito e perder a vez. Mesmo tipo aceita somente o último +2/+4; misto aceita ambos. +4 não exige ausência de cartas da cor ativa; a restrição de tipo de acúmulo continua valendo. A cor do +2 não bloqueia resposta à dívida.
- Repor compra embaralhando os descartes anteriores, preservando a carta do topo. Se todas as demais cartas estiverem em mãos e não houver reposição, comprar apenas o disponível e passar; não inventar cartas.

## Última carta e vitória

- Anunciar Última carta com duas cartas, na própria vez, antes de jogar a penúltima. Se ficar com uma sem anunciar, compra a penalidade imediatamente. Padrão 2, ajustável 0–4; exigência pode ser desligada. Comprar invalida anúncio anterior.
- Esvaziar a mão vence. Se a última carta for +2/+4, o próximo compra o débito antes de calcular pontos, sem prolongar empilhamento depois da vitória. Salto/Retorno finais não impedem vitória.
- Partida única termina nessa vitória. Campeonato soma ao vencedor os valores restantes dos outros: números pelo valor, ações 20, coringas/+4 50. Anfitrião escolhe quantidade de rodadas (1–50, padrão 5) ou meta (50–1000, padrão 200). Maior pontuação vence; empate final compartilha vitória.

## Controle e saídas

- NPCs são manuais, ocupam vagas e só compartilham cartas com seu controlador. Host alterna mão própria/NPCs; não recebe cartas de rivais. Espectadores só recebem dados públicos, inclusive depois do resultado.
- Prazo desligado ou 15–300 segundos. Comprar/anunciar não renova o turno. Salto/Retorno que devolve a vez inicia novo turno/prazo. Expiração ou pulo administrativo compra e passa (dívida integral, se houver).
- Saída/desconexão desiste da partida; cartas permanecem reservadas para pontuar a rodada, sem expor nem destruir cartas. Com apenas um ativo, ele vence; com nenhum, cancela. Retorno precisa de aprovação para outra partida; não recupera mão desistida. Troca de aba ainda conectada não duplica nem desiste.
- Configuração e roster congelados; novos aprovados entram em futura partida. Host pode encerrar manualmente, cancelando a rodada incompleta e preservando os pontos concluídos, sem encerrar a sala. Após fim, voltar ao lobby mantém código/pessoas para selecionar outro jogo. E7 permite troca ativa confirmada: cancela rodada incompleta e preserva a sala. Desativar/expulsar aplica a mesma desistência; desativado permanece espectador com nova aprovação para futura partida. Sessão expulsa fica bloqueada até o host liberar. Sucessão em 60 s transfere NPCs e suas mãos ao novo host; o anterior perde o acesso.

## Aceite

U-01–U-15: baralho, privacidade, compra/descarte, efeitos, empilhamento, anúncio, dois jogadores, vitória, campeonato, presets, NPCs/intervenção e testes. Reusar sessão, sala, transporte, validação, deduplicação e timers existentes, com motor separado em game-uno. Não declarar entrega concluída antes dos testes e demonstrações de ambas as modalidades.
