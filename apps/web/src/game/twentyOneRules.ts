import type {MatchConfig} from '@confrade/shared';
export function twentyOneVictory(config:MatchConfig) {
  return config.mode==='bank'?'Uma ação por jogador, depois uma ação da banca, voltando aos jogadores. A banca para em 17.':config.victory==='exact-21'?'Todos concluem: só 21 vence. Sem 21, mãos válidas empatam; estourar perde.':'Todos concluem: vence a melhor mão até 21; blackjack inicial tem prioridade.';
}
export function twentyOneVisibility(config:MatchConfig) {return config.cardVisibility==='open'?'Cartas abertas para jogadores e espectadores.':'Cartas escondidas: cada pessoa vê apenas suas mãos autorizadas.';}
