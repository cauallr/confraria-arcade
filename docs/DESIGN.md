# Direção visual e lobby — revisão após E4

Solicitação do usuário: fantasia medieval com acabamento moderno/chamativo, 2.5D, mais animação, jogadores ao redor da mesa, lobby sem cena ilustrada, lista de pessoas e início direto. Essas orientações substituem a proposta anterior de taverna/hotspots como menu de sala. Este registro descreve a revisão após E4; a evolução autorizada da E5 está registrada ao final.

## Referências consultadas

- [Board Game Arena — UX Guidelines](https://en.doc.boardgamearena.com/images/5/57/Guidelines_UX_new_compressed.pdf): identificação clara de jogadores, turno e recursos; prioridade das ações e adaptação ao espaço disponível.
- [Poker Now — página oficial](https://www.pokernow.com/): fluxo de criar mesa, compartilhar convite e começar entre amigos.
- [PlayingCards.io — página oficial](https://playingcards.io/): sala compartilhada identificada por código e superfície de jogo sincronizada.

Aplicação dessas referências: informação de jogador pertence ao seu lugar, centro é espaço de jogo, ação principal fica visível e detalhes secundários são recolhíveis. Perspectiva, identidade cromática e arte vetorial são decisões próprias do CONFRADE ARCADE; não foram incorporados login, apostas, chat, avatares personalizados ou regras de outras plataformas.

## Lobby atual

Lista de membros é a tela padrão. Host aprova pedidos e marca quem joga na mesma lista. Rodapé tem Iniciar partida, sem etapa Preparar 21, sem prévia obrigatória e sem confirmação antes de distribuir. Nova rodada também é direta, com os mesmos participantes ainda elegíveis; para mudar o grupo, voltar ao lobby. A confirmação de encerrar sala é preservada, pois encerra o espaço de todos.

Uma aba secundária Jogo e regras reúne seleção dos jogos realmente disponíveis, limite de 1–10 jogadores e regras em português. Alterar vagas é autorizado e validado no servidor, sincronizado aos convidados e limitado ao lobby/fim de rodada. Não há seleção automática de excedentes ou fila. Convidados consultam, sem poder alterar.

21 é o único jogo jogável nesta fase e vem selecionado. Descarte aparece como Em breve, desabilitado para seleção; o servidor também rejeita selecioná-lo como disponível. Outros jogos entrarão nessa área quando forem implementados. Diagnóstico de rede e catálogo ficam fora do lobby e da partida.

O usuário não aprovou a proposta de alternar a compra da banca em soft 17; pediu explicação dos termos. A regra anterior foi mantida: banca automática compra até 16 e para em 17 ou mais, inclusive Ás+6. A UI explica banca/Ás sem exigir jargão. Dobrar, dividir e outras regras avançadas continuam fora do recorte.

## Mesa 2.5D

- Plano de mesa em perspectiva CSS, feltro texturizado, aro em camadas, espessura, sombra projetada e iluminação, com interface/cartas legíveis sobrepostas. Sem mundo 3D de movimentação livre ou dependência WebGL.
- Assentos distribuídos em curvas nas bordas; posição local do próprio jogador no rodapé. A ordem de turnos do servidor permanece intacta. Monogramas são derivados do apelido, sem cadastro de avatar.
- Dados dos adversários ficam nos lugares correspondentes; cartas privadas pertencem somente à mão local. A banca fica na cabeceira e o centro permanece dedicado à mesa/indicação de vez.
- UI combina azul profundo, turquesa, violeta e dourado. Card backs usam o emblema vetorial próprio, sem recursos externos.

## Movimento e feedback

Cartas entram com deslocamento/escalonamento; cartas novas animam sem repetir toda a mão. Carta oculta da banca vira no mesmo slot quando o servidor permite a revelação. Mudança de vez destaca o assento; resultado tem entrada própria, com partículas apenas decorativas para vitória. Luzes ambientais, feedback de botão e entrada de membros completam o movimento.

Animações não seguram a lógica do servidor, não produzem temporizador falso e não revelam dados antecipadamente. prefers-reduced-motion remove movimentos/viradas mantendo estados visíveis. As regras e privacidade do Blackjack permanecem as aprovadas.

## Validação

Unidade cobre 0–10 posições e entradas inválidas. Integração cobre permissão/configuração de vagas e limite aplicado ao início. E2E verifica dez participantes nas bordas, ausência de colisão entre etiquetas, viewport, perspectiva, animação e movimento reduzido, além de lobby direto, configurações sincronizadas, áudio e jogadas. Testes de UI anteriores da taverna foram substituídos pela experiência que o usuário passou a solicitar.

## Evolução autorizada — E5

O usuário aprovou regras novas, pediu personalização pelo anfitrião, gold informado por personagem de RPG e possibilidade de não apostar. Também explicou não conhecer muito Blackjack. Jogo e regras oferece presets Livre, Pontos, Gold e Competitivo; detalhes ficam em Personalizar regras, recolhido por padrão. Dobrar/dividir têm explicações curtas. Gold individual só aparece quando esse modo é aplicado, sem saldo distribuído automaticamente.

A aba Jogadores continua como principal. Cadastro de NPCs fica em Personagens do anfitrião, recolhido; a lista exibe pessoas reais e personagens efetivamente criados, com seleção de quem joga. Nenhuma cena ilustrada voltou ao fluxo.

Na mesa, Controlar mão fica no topo e alterna apenas mãos autorizadas. Duas mãos aparecem lado a lado; estado/total e destaque indicam qual está ativa. Em telas curtas, banca fica compacta e aviso de vez não cobre as mãos. E2E verifica essa separação geométrica. Placar fica em Detalhes; fim de partida aparece também no rodapé. A lateral permanece estável ao mudar de rodada, enquanto cartas/assentos repetem suas animações. Confirmações limitadas a encerramentos que cancelam a partida/sala.

## Entrada e catálogo — revisão da E6

O usuário substituiu o formulário inicial por jogo → pop-up de apelido → criação. Convite abre diretamente o pop-up de entrada, sem entrar só porque há apelido salvo. Entrada por código é um botão que abre esse mesmo fluxo. Não há modal intermediário de apresentação do jogo. Foco no apelido, Escape com retorno ao card e fechamento bloqueado durante a confirmação da solicitação.

O catálogo reúne 21, Última Runa (unificado ao UNO por aprovação) e cinco cartões Em breve: Aposta de cavalo, Ludo, Poker, Bingo e Quebra-cabeça. Anúncios são desabilitados, não criam salas e não implementam seus jogos. Ícones e molduras usam código/CSS, sem imagens ou marcas copiadas.

Última Runa mantém mesa em perspectiva, assentos nas bordas e detalhes retráteis. Topo de descarte, cor/sentido e compra ficam na cabeceira; mão local é uma faixa rolável na parte próxima do jogador. Cores também têm nomes/símbolos; jogadas legais têm contorno luminoso. Coringa pede cor, anúncio tem botão próprio e eventos/penalidade ficam visíveis no rodapé. Troca de personagem usa o seletor já conhecido do 21.

QA revisou catálogo/pop-ups e mesa em desktop/paisagem. A entrada em paisagem foi compactada para que o botão de confirmação fique integralmente no viewport; regressão cobre essa geometria. Mesa mantém aviso de vez separado da faixa de cartas. O restauro de foco não depende somente do autofocus do React antes do dialog abrir.

## Revisão E7 — 21/11/2026

TableDetails compartilha lateral retrátil de ambos os jogos. Convite e controles da mesa têm prioridade; placar compacto, pessoas/administração, regras e som são agrupados. Distribuição e compras da Runa partem do monte; jogadas saem do assento correspondente e aterrissam numa pilha central de até seis descartes. A mão selecionada permanece estável até escolha explícita, e voos respeitam movimento reduzido. Música/MP3 retirados; apenas efeitos sonoros locais com mute/volume persistidos, sem alterar relógio ou regras.

## Revisão E8 — controle e legibilidade

A marca exibida passa a Confraria Arcade; a entrada por código fica antes da apresentação/catálogo. Há dez anúncios Em breve, sem implementação de jogos futuros.

Na Runa, seleção automática do ator controlado é separada da perspectiva do assento: NPC troca a mão de ação, mas não move o mestre/avatares. Painel privado lateral aberto mostra todas as mãos autorizadas, com rolagem. Banner identifica Você joga como [nome], personagem/sua mão e quantidade; seleção manual é consulta só nesse turno. Na próxima vez, o ator controlado assume. Assentos de NPC já expostos no painel dispensam versos decorativos que encostavam na mão principal. Em paisagem baixa, assentos densos ficam nas faixas externas e o aviso de turno permanece integral.

Revisados foco visível, teclado, nomes acessíveis, redução de movimento, cor + nome/símbolo, contraste dos tons de cartas e mensagens. O painel é removido imediatamente quando o mestre perde o papel. Avisos de conexão ficam visíveis sobre a mesa; erro de capacidade oferece nova tentativa. Não se afirma certificação integral de acessibilidade por esta revisão.

## Ajuste posterior — controles integrados e perfil

O usuário rejeitou a faixa inferior de ações: ambos os jogos agora montam botões e mensagens dentro da área da mesa, sem rodapé externo. Cartas e aviso de vez têm espaço próprio; no 21 dividido, o aviso sobe para não cobrir as mãos. O avatar do jogador permanece visível em paisagem baixa no canto, enquanto o banner da Runa identifica a mão controlada.

Perfil opcional fica no topo fora da partida, sem formulário obrigatório na página inicial. O modal permite salvar somente no navegador ou cadastrar/entrar com identificador e senha; explica foto local/miniatura compartilhada, servidor responsável e ausência de recuperação por e-mail. Foto deve ser cosmética: não confere aprovação, controle de personagem, saldo ou visibilidade privada. A identidade de RPG pode representar diferentes personagens; retratos próprios de NPC estão propostos, sem atribuir automaticamente a foto do mestre a todos eles.

## Ritmo da mesa e transição de câmera

Correção pedida pelo usuário após jogar: carta comprada/resultado precisam ser percebidos antes de mudar o personagem. A mão anterior permanece visível por 2,2 segundos com seu estado atualizado. Em seguida a câmera faz um movimento de 850 ms na direção do próximo assento, a mão anterior sai e a próxima entra em 300 ms. O aviso junto aos controles mostra resultado e próximo personagem; Continuar adianta a espera sem eliminar a transição. Assentos retornam às mesmas posições, sem trocar o avatar do jogador pelo personagem controlado.

21 exibe uma faixa de identidade acima das cartas: Você joga como [nome], VOCÊ/PERSONAGEM, Mão N de M, total, estouro/blackjack e gold quando aplicável. As duas mãos divididas preservam seus números e destaque da mão exibida durante a resolução. Seleção manual expira quando a vez muda; resultado final conserva a última mão visualizada. Decorações de baralho/texto centrais foram retiradas para não atravessar esse aviso.

Runa usa voos de 950 ms para jogar, 750 ms para comprar e 650 ms na distribuição, com espaçamento mais legível. Compras de penalidade começam depois do descarte. Na distribuição inicial, o aviso indica o andamento e habilita ações ao terminar. Mesa com altura intermediária recebe ajuste do descarte para não sobrepor a faixa da mão. Movimento reduzido mantém cartas/nomes e tempo de leitura, sem deslocar câmera/cartas.
