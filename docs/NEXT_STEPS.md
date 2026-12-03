# Próximas melhorias — mesas para sessões de RPG

Plano solicitado em 21/11/2026. Não é uma nova entrega iniciada nem altera as regras aprovadas. Consultar PRD, ROADMAP, PROGRESS e PENDING_DECISIONS antes da execução. Fechar o aceite externo da E8 primeiro; cada etapa abaixo termina com uma experiência jogável e verificada.

## Prioridade 0 — fechar a experiência já implementada

- Resolver o acesso pelo celular a partir do diagnóstico real da rede; testar os dois jogos em dois aparelhos físicos.
- Validar a mesa com controles incorporados, lateral retrátil, movimentos reduzidos, diferentes quantidades de pessoas e até dez mãos do mestre.
- Confirmar no mundo real que o mestre identifica o personagem ativo, não confunde seu jogador com NPC e não vê mãos de outros humanos.
- Publicar no repositório privado somente após autorização e observar a CI Linux/Windows. Registrar pendências sem declarar aceite fictício.

## Etapa proposta A — clareza para quem não conhece jogos de cartas

Objetivo: um grupo começar e concluir uma rodada de cada jogo sem explicação externa e sem interromper a interpretação.

- Ajuda contextual curta ao lado da decisão: “Pedir carta”, “Parar”, “Dobrar”, “Dividir par”, banca e Ás no 21; compra, combinação, coringa, penalidade e anúncio na Runa.
- Resumo das regras efetivas do anfitrião antes da partida. Reutilizar configuração autoritativa; não criar explicações divergentes do motor.
- Evidenciar por que uma ação está bloqueada e de quem é a vez; feedback público de ações e feedback privado da mão controlada.
- Dicas dispensáveis e não obrigatórias; evitar sequências de modais durante uma sessão.
- Aceite: jogador iniciante encontra o próximo passo nos dois jogos, mestre controla vários NPCs sem perder a vez e todas as ações continuam acessíveis por toque/teclado.

## Etapa proposta B — personalização de jogador e personagens

Base disponível: perfil local ou conta opcional com identificador/senha, foto, login entre aparelhos no mesmo servidor, edição, saída e exclusão. Salas/cartas/gold continuam separados do cadastro.

- Evoluir o cadastro já disponível: definir recuperação de senha, hospedagem e eventual vínculo com identidade de jogo apenas após as decisões anotadas. Hoje o login recupera perfil, sem restaurar sala/poderes.
- Separar a pessoa que joga dos personagens da cena de RPG. Propor retratos e indicação persistente do controlador por personagem, sem expor cartas privadas.
- Preservar o fluxo rápido por convite/apelido e a necessidade de aprovação do anfitrião. Foto ou conta não concede poderes.
- Aceite: convidados jogam sem cadastro; conta funciona entre aparelhos no mesmo servidor; trocar retrato não troca mão/papel; exclusão e falhas de imagem possuem comportamento claro.

## Etapa proposta C — aprimorar o 21

- Assento estável, aviso explícito de mão e transição de câmera do 21 foram implementados por pedido posterior do usuário; aprimorar a partir da validação dessas mudanças.
- Melhorar divisão de mãos: destacar a mão atual, valor comprometido, próxima decisão e resultado de cada mão sem sobreposição no celular.
- Mostrar de forma compreensível a resolução da banca e o motivo da vitória/empate/perda, incluindo blackjack inicial e Ás.
- Revisar o modo Gold como registro fictício da cena: valor informado por personagem, saldo antes/depois e devolução/cancelamento claros; continuar permitindo jogar sem aposta.
- Considerar resumo de sessão/transferência de valores para a ficha de RPG. Persistência, exportação e alterações de saldo exigem regras específicas antes de implementar.
- Aceite: rodada livre, competitiva, dobrada/dividida e cancelada compreensíveis, resultados reprodutíveis no servidor, sem dinheiro real e sem saldo criado automaticamente.

## Etapa proposta D — aprimorar a Última Runa

- Refinar trajetórias/tempos de distribuição e descarte por assento, mantendo o resultado independente de animações e uma fila visual que não esconda jogadas rápidas.
- Aprimorar a seleção de cor e a leitura de +2/+4, direção, pulo e pilha de compra; símbolos e texto além da cor.
- Aviso de última carta mais evidente para a mão controlada, sem anunciar automaticamente e sem mudar a penalidade aprovada.
- Revisar campeonatos e resumo da pontuação, inclusive penalidade da última carta e cartas de quem desistiu.
- Reforçar consulta das dez mãos do mestre no celular sem misturar humanos adversários ou ocupar a área de ação.
- Aceite: fluxos de compra/passe/coringa/empilhamento/anúncio/penalidade/rodada final funcionam com NPCs, humanos e espectadores; nenhuma carta privada aparece no cliente errado.

## Etapa proposta E — continuidade durante a sessão

- Avaliar pausa/retomada, persistência de sala, entrada tardia e retomada após desconexão como propostas de produto. Hoje desconectar continua sendo desistência conforme aprovado.
- Definir se a mesa deve sobreviver a reinício do servidor e como evitar duplicar gold ou restaurar mãos abandonadas.
- Medir duração real, cliques para iniciar e uso em celular; ajustar com evidência de sessões de RPG, sem analytics pessoal obrigatório.
- Ampliar validação para navegadores e aparelhos realmente usados pelo grupo e carga prolongada, além da amostra sintética local.

## Ordem e limites

A → B → C → D → E é a sequência proposta após o aceite da E8; problemas observados em partidas reais podem mudar a prioridade. Antes de executar, transformar a etapa escolhida em tarefas/aceites no ROADMAP e atualizar PROGRESS. Decisões de regra, conta ou continuidade aguardam o usuário; detalhes internos de implementação podem ser resolvidos tecnicamente. Nenhum anúncio “Em breve” vira um novo jogo por este plano.
