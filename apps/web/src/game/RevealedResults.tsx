import {useState} from 'react';
import type {PublicRound} from '@confrade/shared';
import {Modal} from '../ui/Modal.js';
import {PlayingCard} from './PlayingCard.js';
const results={win:'Vitória',loss:'Derrota',push:'Empate'};
export function RevealedResults({round}:{round:PublicRound}) {
  const [closed,setClosed]=useState(false);
  return <><button className="secondary" onClick={()=>setClosed(false)}>Cartas e resultados</button>{!closed&&<Modal title="Cartas e resultados" onClose={()=>setClosed(true)}><div className="round-card-results"><p>Rodada {round.number}{round.cancelled?' · Cancelada, sem resultado':''}. Revelação escolhida pelo anfitrião antes de começar.</p>{round.dealer.cards.length>0&&<article aria-label="Cartas da banca"><h3>Banca</h3><strong>{round.dealer.total} pontos{round.dealer.total!==null&&round.dealer.total>21?' · Estourou':round.dealer.blackjack?' · Blackjack':''}</strong><div className="result-cards">{round.dealer.cards.map((card,i)=><PlayingCard key={i} card={card} index={i}/>)}</div></article>}{round.players.map(player=><article key={player.id} data-testid="revealed-player-result" aria-label={`Resultado de ${player.nickname}`}><h3>{player.nickname}</h3>{player.hands?.map((hand,index)=><section key={index}><strong>{player.hands!.length>1?`Mão ${index+1} · `:''}{hand.result?results[hand.result]:'Sem resultado'} · {hand.total} pontos{hand.status==='bust'?' · Estourou':hand.status==='withdrawn'?' · Desistiu':hand.blackjack?' · Blackjack':''}</strong><div className="result-cards">{hand.cards.map((card,i)=><PlayingCard key={i} card={card} index={i}/>)}</div></section>)}</article>)}</div></Modal>}</>;
}
