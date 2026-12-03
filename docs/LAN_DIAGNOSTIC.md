# Diagnóstico de acesso local

Registro em 21/11/2026. O usuário não conseguiu abrir os links no celular. O PC executa o projeto, mas acesso no próprio PC não comprova acesso de outro dispositivo. P-16 continua pendente. Não foram alterados firewall, VPN, roteador ou projetos externos.

## O que verificar ao retornar

1. Na raiz do projeto, manter `npm run dev` aberto e aguardar frontend/backend estarem prontos. Durante recompilações dos pacotes, o backend reinicia e salas em memória desaparecem. Não fechar o terminal durante a partida.
2. No PC, abrir `http://localhost:5173` e confirmar “Conectado”. Abrir também `/api/health` no mesmo endereço: deve responder JSON com status ok.
3. No PC, abrir o endereço da interface Wi-Fi exibido pelo projeto. Na inspeção atual, Wi-Fi 3 possui IPv4 `192.168.1.3`, máscara `255.255.255.0`. O endereço pode mudar; não fixá-lo como garantia permanente.
4. Conectar o celular à mesma rede local do PC e usar **http**, incluindo a porta `5173`. O endereço `26.43.201.212` pertence ao Radmin VPN; `192.168.112.1` é o adaptador virtual WSL. Não são equivalentes ao Wi-Fi para um celular sem essa rede virtual.
5. Se o navegador mostrar erro, guardar URL e mensagem exatas. HTTP 404 significa resposta de um servidor; tempo esgotado/conexão recusada exige investigar caminho de rede/processo/porta. Não pressupor a causa pelo texto informal “página não encontrada”.
6. Se o PC atende e o celular não conecta, verificar rede de convidados/isolamento de clientes, VPN/dados móveis e permissão do Node no firewall da rede privada. Fazer somente com o dono do equipamento; não desativar proteção nem abrir portas públicas indiscriminadamente.

## Portas

Desenvolvimento: Vite atende `0.0.0.0:5173` e encaminha `/api` e `/socket.io` para o Node na porta 3001; o celular usa somente a URL do Vite. Em produção, após `npm run build` e `npm start`, a URL é a porta 3001, que entrega frontend e API juntos. Não misturar os dois modos.

O servidor aceita origens dos endereços locais conhecidos e pode receber `ALLOWED_ORIGINS` no `.env` do próprio projeto para outra origem deliberadamente usada. Isso não corrige bloqueio de rede anterior ao HTTP. Não é necessário configurar CORS aberto.

## Validação final

Com a página acessível, iniciar as duas mesas em aparelhos físicos distintos, aprovar um convidado e incluir personagem do mestre. Conferir efeitos (após um toque), botões dentro da cena, troca de mão na Runa e privacidade. Anotar aparelhos/navegadores e resultado em PROGRESS/E8_ACCEPTANCE, sem marcar P-16 concluído antes desse relato.

## Evidência local desta continuação

Com os processos estáveis, / e /api/health responderam HTTP 200 tanto em 127.0.0.1:5173 quanto em 192.168.1.3:5173; JSON identificou Confraria Arcade/E8. netstat confirmou listeners 0.0.0.0:5173 e 0.0.0.0:3001. Isso foi medido no próprio PC; não prova conectividade do celular nem identifica a causa do erro relatado.
