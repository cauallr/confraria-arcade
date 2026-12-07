import type {Room} from '@confrade/shared';
import type {RoomsModel} from './types.js';
import {twentyOneVictory,twentyOneVisibility} from '../game/twentyOneRules.js';

export function TwentyOneModePicker({room,rooms,host,disabled}:{room:Room;rooms:RoomsModel;host:boolean;disabled:boolean}) {
  return <section className="lobby-21-mode" aria-label="Modalidade da mesa de 21">
    <strong>Quem disputa o 21?</strong>
    <div className="lobby-mode-buttons">{([['competitive','Entre jogadores · sem banca'],['bank','Contra a banca']] as const).map(([mode,label])=><button key={mode} className="secondary" aria-pressed={room.settings.mode===mode} disabled={disabled||!host||room.settings.mode===mode} onClick={()=>{void rooms.command({action:'configure-game',expectedRoomRevision:room.revision,settings:{...room.settings,mode,dealer:mode==='competitive'?'automatic':room.settings.dealer}});}}>{label}</button>)}</div>
    <p>{room.settings.mode==='competitive'?'Uma ação por jogador, seguindo os assentos. Quem para, chega a 21 ou estoura sai da sequência.':'Blackjack tradicional contra a banca.'} {twentyOneVictory(room.settings)} {twentyOneVisibility(room.settings)}</p>
    <small>Vitória, cartas abertas e outras opções ficam em Jogo e regras.</small>
  </section>;
}
