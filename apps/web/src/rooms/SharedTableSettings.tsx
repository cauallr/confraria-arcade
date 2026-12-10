import {SettingHelp} from '../ui/SettingHelp.js';
import {useState} from 'react';
import {DEFAULT_TABLE_PO, DEFAULT_TABLE_SETTINGS, GAME_CATALOG, pokerChipsSchema, tableGameSchema} from '@confrade/shared';
import type {TableGame, Room, TableSettings} from '@confrade/shared';
import type {RoomsModel} from './types.js';

type Player={id:string;nickname:string};
type Props={room:Room;rooms:RoomsModel;host:boolean;disabled:boolean;players:Player[];order:string[];onOrder:(ids:string[])=>void};

function Fund({player,value,rooms,disabled}:{player:Player;value:number;rooms:RoomsModel;disabled:boolean}) {
  const [draft,setDraft]=useState(String(value));
  function save() {
    const parsed=pokerChipsSchema.safeParse(draft.trim()?Number(draft):NaN);
    if(!parsed.success){setDraft(String(value));return;}
    if(parsed.data!==value) void rooms.command({action:'fund-table',playerId:player.id,amount:parsed.data});
  }
  return <SettingHelp name="Saldo de PO" description="Ajusta o saldo disponível deste participante para todos os jogos da sala. Salva ao sair do campo ou pressionar Enter."><label>{player.nickname}
    <input type="number" inputMode="numeric" aria-label={'PO de '+player.nickname} value={draft} min={0} max={1_000_000_000} disabled={disabled} onBlur={save}
      onChange={event=>setDraft(event.target.value)} onKeyDown={event=>{if(event.key==='Enter') event.currentTarget.blur();}}/>
  </label></SettingHelp>;
}

export function SharedTableSettings({room,rooms,host,disabled,players,order,onOrder}:Props) {
  const applied=room.tableSettings??DEFAULT_TABLE_SETTINGS;
  const [draft,setDraft]=useState<TableSettings>(applied);
  const locked=disabled||!host;
  const dirty=JSON.stringify(draft)!==JSON.stringify(applied);
  const valid=Object.values(draft.bets).every(bet=>Number.isInteger(bet.amount)&&bet.amount>=0&&bet.amount<=10000);
  const wagerGames = GAME_CATALOG.flatMap(game => {
    const id = tableGameSchema.safeParse(game.id);
    return id.success ? [{ id: id.data, title: game.title }] : [];
  });
  function changeBet(game:TableGame, change:Partial<TableSettings['bets'][TableGame]>) {
    setDraft(current=>({...current,bets:{...current.bets,[game]:{...current.bets[game],...change}}}));
  }
  function move(index:number,step:number) {
    const ids=[...order];const target=index+step;
    if(target<0||target>=ids.length)return;
    [ids[index],ids[target]]=[ids[target]!,ids[index]!];onOrder(ids);
  }
  return <section className="shared-table-settings">
    <h3>Lugares e PO da sala</h3>
    <SettingHelp name="Ordem dos assentos" description="Sorteia os lugares a cada partida ou usa a ordem que o anfitrião montou com as setas abaixo."><label>Ordem dos assentos<select value={draft.order} disabled={locked} onChange={event=>setDraft({...draft,order:event.target.value as TableSettings['order']})}>
      <option value="shuffle">Sortear a cada partida</option><option value="manual">Montar a ordem à mão</option>
    </select></label></SettingHelp>
    {draft.order==='manual'&&<ol className="lobby-seat-order">{order.map((id,index)=>{
      const name=players.find(player=>player.id===id)?.nickname;
      return <li key={id}><strong>{name}</strong>
        {host&&<><button type="button" className="secondary" aria-label={'Subir '+name} disabled={locked||index===0} onClick={()=>move(index,-1)}>↑</button>
        <button type="button" className="secondary" aria-label={'Descer '+name} disabled={locked||index===order.length-1} onClick={()=>move(index,1)}>↓</button></>}
      </li>;
    })}</ol>}
    <div className="table-wager-options">
      {wagerGames.map(game=><div key={game.id}>
        <SettingHelp name="Ativar aposta em PO" description="Usa o saldo da sala neste jogo. No Poker, desligar muda para fichas de treino."><label><input type="checkbox" disabled={locked} checked={draft.bets[game.id].enabled} onChange={event=>changeBet(game.id,{enabled:event.target.checked})}/> Apostar PO no {game.title}</label></SettingHelp>
        <SettingHelp name="PO por rodada" description="Quanto cada participante paga para entrar na rodada. No Poker, zero usa os blinds ou a entrada nas regras do jogo."><label>PO por rodada · {game.title}<input type="number" min={0} max={10000} value={draft.bets[game.id].amount} disabled={locked||!draft.bets[game.id].enabled}
          onChange={event=>changeBet(game.id,{amount:Number(event.target.value)})}/></label></SettingHelp>
      </div>)}
    </div>
    {draft.bets['twenty-one'].enabled&&draft.bets['twenty-one'].amount>0&&room.settings.scoring==='gold'&&
      <p className="settings-help">No 21, selecione Livre ou Por pontos para apostar os PO da sala.</p>}
    <p className="settings-help">Os saldos valem em todos os jogos da sala. No Poker, 0 usa os blinds ou a entrada das regras. Com apostas desligadas, o Poker usa fichas de treino.</p>
    {host&&<button className="secondary" type="button" disabled={locked||!dirty||!valid} onClick={()=>{void rooms.command({action:'configure-shared-table',settings:draft});}}>Aplicar lugares e apostas</button>}
    <div className="table-lobby-funds">{players.map(player=>{
      const po=room.po?.[player.id]??room.pokerFunds?.[player.id]??DEFAULT_TABLE_PO;
      return <Fund key={player.id+':'+po} player={player} value={po} rooms={rooms} disabled={locked}/>;
    })}</div>
  </section>;
}
