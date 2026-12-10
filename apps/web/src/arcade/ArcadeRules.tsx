import { HORSE_BET_SECONDS, HORSE_MAX_STAKE } from '@confrade/shared';

export function ArcadeRules({ game }: { game: 'horse-racing' | 'arm-wrestling' }) {
  return game === 'horse-racing' ? <ol className="arcade-rules">
    <li>Escolha um dos cinco cavalos, informe entre 1 e {HORSE_MAX_STAKE.toLocaleString('pt-BR')} PO e confirme. Cada jogador tem um bilhete por corrida.</li>
    <li>A largada acontece após {HORSE_BET_SECONDS} segundos. O anfitrião pode largar antes assim que houver uma aposta.</li>
    <li>O retorno dos bilhetes vencedores aparece após a chegada e entra no saldo da sala. Consulte as corridas anteriores em Histórico.</li>
  </ol> : <ol className="arcade-rules">
    <li>Escolha até 10 participantes no lobby. Com uma pessoa, o adversário é Brasa, o Ferreiro. Com mais jogadores, os vencedores avançam na chave até a final.</li>
    <li>Os desafios são sorteados em ordem diferente para cada lado. Toque no alvo, percorra a curva, siga a sequência numérica, acerte a barra ou aperte rapidamente quando aparecer o comando. A torcida acompanha os dois campos.</li>
    <li>A vantagem ao fim dos desafios decide quem avança. Após dois desempates sem vencedor, a vaga é decidida por sorteio.</li>
  </ol>;
}
