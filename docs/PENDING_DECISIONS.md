# Pendências para a volta do dono do produto

## Atualização de hospedagem - 03/12/2026

Usuário escolheu Render Free, sem armazenamento durável, e autorizou o repositório privado `cauallr/confraria-arcade`. Publicado em **https://confraria-arcade.onrender.com/**, com testes externos de 21/Runa e privacidade aprovados; detalhes em RENDER.md/PROGRESS.md. Acesso do GitHub/Render e primeiro deploy confirmados. CI Linux aprovada; CI Windows com execução serial ainda precisa de resultado completo. O aviso de cadastro temporário permanece obrigatório. A pergunta histórica sobre onde hospedar está respondida para esta fase; armazenamento durável/backup continuam sendo evolução futura. P-16 deve ser repetido com a URL pública em dois aparelhos físicos.

Atualizado em 21/11/2026. O usuário está ausente e pediu para guardar perguntas. Nenhuma resposta é presumida pelo tempo decorrido.

## Validação e acesso pelo celular — P-16

Relato recebido: troca automática de mãos parece funcionar no PC; nenhum dos links testados abriu no celular, com mensagem descrita como “página não encontrada”. Não há confirmação de sessão física desta versão com dois aparelhos. O aceite da E8 permanece aberto.

Quando puder testar, registrar:

- PC e celular estavam no mesmo Wi-Fi? Qual era o IPv4 do celular e havia VPN/dados móveis ativos?
- Qual URL exata foi aberta e qual mensagem apareceu? Distinguir HTTP 404 de falha de conexão/tempo esgotado.
- Aparelhos/navegadores e resultado de uma partida de 21 e outra de Última Runa, com humano convidado e personagem do mestre; conferir troca automática, mãos privadas e controles dentro da cena.

Diagnóstico local e roteiro: LAN_DIAGNOSTIC.md. Não houve modificação de firewall, roteador ou configurações externas ao projeto.

## Repositório privado e CI — F-01/P-14

Código, workflow e pipeline local estão prontos. Falta definir/autorizar o repositório GitHub privado e o envio do conteúdo para observar a CI real. Nenhum remoto foi criado e não houve commit/push/publicação. A implementação local não comprova execução num runner remoto.

## Evoluções do cadastro e dos personagens

Cadastro opcional já implementado com identificador/senha, nome/foto, edição, saída, exclusão e SQLite local. Também é possível salvar só no navegador. Login em outro aparelho recupera o perfil no mesmo servidor; não restaura sala, aprovação, cartas ou gold. As escolhas internas de autenticação não ficaram aguardando resposta. Detalhes em ACCOUNTS.md.

Para etapas futuras, confirmar depois:

1. Haverá recuperação de senha por e-mail ou outro provedor? Hoje não há e-mail nem recuperação; as credenciais devem ser guardadas.
2. Onde hospedar e manter backup dos cadastros? O banco atual fica em .data dentro do projeto e não foi publicado.
3. A conta deve futuramente recuperar a identidade de sala entre aparelhos? Isso mudaria as regras de sessão/desistência, que continuam preservadas.
4. Foto será somente do jogador ou também haverá retrato independente por personagem do mestre? O plano separa pessoa e personagem.

Não há necessidade de responder enquanto estiver fora. Estas escolhas não bloqueiam mesas, cadastro ou perfil local. Plano futuro em NEXT_STEPS.md.
