import {SettingHelp} from '../ui/SettingHelp.js';
import { useState } from 'react';
import { DEFAULT_TABLE_PO, pokerChipsSchema } from '@confrade/shared';
import type { Room } from '@confrade/shared';
import type { RoomsModel } from '../rooms/types.js';

const poFormat = new Intl.NumberFormat('pt-BR');

export function TableFunds({room,rooms,disabled}:{room:Room;rooms:RoomsModel;disabled:boolean}) {
  const [selected,setSelected]=useState('');
  const [input,setInput]=useState('');
  const [feedback,setFeedback]=useState('');
  const [openByDefault]=useState(room.flow?.waiting===true);
  const players=[...room.members.filter(player=>player.participation==='approved'),...room.npcs];
  const player=players.find(candidate=>candidate.id===selected)??players[0];
  if(!player)return null;

  const playerId=player.id;
  const poker=room.tableSettings?.bets.poker.enabled===false?null:room.poker;
  const pokerSeat=poker?.players.find(seat=>seat.id===player.id);
  const balance=pokerSeat?.stack??room.po?.[player.id]??room.pokerFunds?.[player.id]??DEFAULT_TABLE_PO;
  const pending=poker?room.pokerAdjustments?.[player.id]??0:0;
  const deferred=!!pokerSeat&&poker?.phase!=='result';
  const amount=pokerChipsSchema.positive().safeParse(Number(input));

  async function adjust(direction:1|-1) {
    if(disabled||!amount.success||balance+pending+amount.data*direction<0)return;
    setFeedback('');
    if(await rooms.command({action:'adjust-table-po',playerId,delta:amount.data*direction})) {
      setInput('');
      setFeedback(deferred?'Ajuste registrado para o fim da mão.':direction===1?'PO adicionados.':'PO retirados.');
    }
  }

  return <details className="details-card table-funds" open={openByDefault}>
    <summary>Ajustar PO</summary>
    <form onSubmit={event=>{event.preventDefault();void adjust(1);}}>
      <SettingHelp name="Jogador para ajustar PO" description="Escolha de quem é o saldo que você quer alterar na mesa."><label>Jogador para ajustar PO
        <select value={player.id} disabled={disabled} onChange={event=>{setSelected(event.target.value);setFeedback('');}}>
          {players.map(candidate=><option key={candidate.id} value={candidate.id}>{candidate.nickname}</option>)}
        </select>
      </label></SettingHelp>
      <p className="table-funds-balance">Saldo de {player.nickname} <strong>{poFormat.format(balance)} PO</strong></p>
      {pending!==0&&<small>{pending>0?'+':'−'}{poFormat.format(Math.abs(pending))} PO após a mão</small>}
      {deferred&&<small>O ajuste entra no saldo quando a mão terminar.</small>}
      <SettingHelp name="Quantidade de PO" description="Informe quantos PO quer adicionar ou retirar do saldo do jogador escolhido."><label>Quantidade de PO
        <input type="number" inputMode="numeric" min="1" max="1000000000" step="1" value={input} disabled={disabled}
          onChange={event=>setInput(event.target.value)}/>
      </label></SettingHelp>
      <div className="management-actions table-funds-actions">
        <button type="submit" disabled={disabled||!amount.success}>Adicionar PO</button>
        <button type="button" className="secondary" disabled={disabled||!amount.success||amount.data>balance+pending}
          onClick={()=>{void adjust(-1);}}>Retirar PO</button>
      </div>
      {feedback&&<p role="status">{feedback}</p>}
    </form>
  </details>;
}
