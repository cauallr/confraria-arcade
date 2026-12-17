import type {ReactNode} from 'react';
import {SettingHelp} from '../ui/SettingHelp.js';
import {useState} from 'react';
import {DEFAULT_TABLE_PO, DEFAULT_TABLE_SETTINGS, GAME_CATALOG, pokerChipsSchema, tableGameSchema} from '@confrade/shared';
import type {TableGame, Room, TableSettings} from '@confrade/shared';
import type {RoomsModel} from './types.js';

type Player={id:string;nickname:string};
type Props={capacity:ReactNode;gallop:boolean;room:Room;rooms:RoomsModel;host:boolean;disabled:boolean;players:Player[];order:string[];onOrder:(ids:string[])=>void};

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

export function SharedTableSettings({capacity,gallop,room,rooms,host,disabled,players,order,onOrder}:Props) {
  const applied=room.tableSettings??DEFAULT_TABLE_SETTINGS;
  const [draft,setDraft]=useState<TableSettings>(applied);
  const locked=disabled||!host;
  const dirty=JSON.stringify(draft)!==JSON.stringify(applied);
  const valid=Object.values(draft.bets).every(bet=>Number.isInteger(bet.amount)&&bet.amount>=0&&bet.amount<=10000);
  const wagerGames = GAME_CATALOG.flatMap(game => {
    if(game.id!==room.selectedGameId||(game.id==='horse-racing'&&!gallop))return [];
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
  return <>
  <section id="lobby-seats" tabIndex={-1} className="lobby-config-section shared-table-settings" aria-labelledby="seats-title">
    <h3 id="seats-title">Mesa e apostas</h3>
    {host&&<p className="section-guidance">As vagas mudam na hora. Confirme a ordem e as apostas no fim desta seção.</p>}
    <div className="settings-grid">
    {capacity}
    <SettingHelp name="Ordem dos assentos" description="Sorteia os lugares a cada partida ou usa a ordem que o anfitrião montou com as setas abaixo."><label>Ordem dos assentos<select value={draft.order} disabled={locked} onChange={event=>setDraft({...draft,order:event.target.value as TableSettings['order']})}>
      <option value="shuffle">Sortear a cada partida</option><option value="manual">Montar a ordem à mão</option>
    </select></label></SettingHelp>
    </div>
    {!!room.poolSize&&<p className="settings-help">{draft.order==='shuffle'?'As duplas serão sorteadas ao iniciar.':'A ordem forma as duplas de dois em dois. Use as setas para mudar os parceiros.'}</p>}
    {draft.order==='manual'&&<ol className="lobby-seat-order">{order.map((id,index)=>{
      const name=players.find(player=>player.id===id)?.nickname;
      return <li key={id}><strong>{room.poolSize?'Dupla '+(Math.floor(index/2)+1)+' · ':''}{name}</strong>
        {host&&<><button type="button" className="secondary" aria-label={'Subir '+name} disabled={locked||index===0} onClick={()=>move(index,-1)}>↑</button>
        <button type="button" className="secondary" aria-label={'Descer '+name} disabled={locked||index===order.length-1} onClick={()=>move(index,1)}>↓</button></>}
      </li>;
    })}</ol>}
    {wagerGames.length>0&&<div className="table-wager-options">
      {wagerGames.map(game=><div key={game.id}>
        <SettingHelp name="Ativar aposta em PO" description="Usa o saldo da sala neste jogo."><label>Apostas · {game.id==='horse-racing'?'Galope multiplayer':game.title}
          <select disabled={locked} value={draft.bets[game.id].enabled?'on':'off'} onChange={event=>changeBet(game.id,{enabled:event.target.value==='on'})}>
            <option value="off">Sem aposta</option>
            <option value="on">Apostar PO</option>
          </select>
        </label></SettingHelp>
        <SettingHelp name="PO por rodada" description="Quanto cada participante paga para entrar na rodada."><label>{game.id==='twenty-one'&&room.settings.scoring==='points'&&room.settings.ending==='rounds'?'PO pelo campeonato':room.poolSize?'PO pelo torneio':'PO por partida'} · {game.id==='horse-racing'?'Galope multiplayer':game.title}<input type="number" min={0} max={10000} value={draft.bets[game.id].amount} disabled={locked||!draft.bets[game.id].enabled}
          onChange={event=>changeBet(game.id,{amount:Number(event.target.value)})}/></label></SettingHelp>
      </div>)}
    </div>}
    {room.selectedGameId==='twenty-one'&&draft.bets['twenty-one'].enabled&&draft.bets['twenty-one'].amount>0&&room.settings.scoring==='gold'&&
      <p className="settings-help">No 21, selecione Livre ou Por pontos para apostar os PO da sala.</p>}
    {room.selectedGameId==='twenty-one'&&room.settings.scoring==='points'&&room.settings.ending==='rounds'&&<p className="settings-help">A entrada é única e o maior placar leva o pote ao final.</p>}
    {room.selectedGameId==='poker'&&<p className="settings-help">Com valor zero, valem os blinds ou a entrada das regras. Com apostas desligadas, o Poker usa fichas de treino.</p>}
    {room.selectedGameId==='horse-racing'&&!gallop&&<p className="settings-help">Cada jogador escolhe os cavalos e os valores no bilhete antes da largada.</p>}
    {dirty&&host&&<p className="settings-pending" role="status">Alterações ainda não aplicadas.</p>}
    {host&&<button className="secondary" type="button" disabled={locked||!dirty||!valid} onClick={()=>{void rooms.command({action:'configure-shared-table',settings:draft});}}>Aplicar lugares e apostas</button>}
  </section>
  <section id="lobby-balances" tabIndex={-1} className="lobby-config-section" aria-labelledby="balances-title">
    <h3 id="balances-title">Saldos em PO</h3>
    <p className="section-guidance">Os saldos valem em todos os jogos da sala.{host&&' Pressione Enter ou saia do campo para salvar.'}</p>
    {!players.length&&<p className="settings-help">Os participantes aprovados aparecerão aqui.</p>}
    <div className="table-lobby-funds">{players.map(player=>{
      const po=room.po?.[player.id]??room.pokerFunds?.[player.id]??DEFAULT_TABLE_PO;
      return <Fund key={player.id+':'+po} player={player} value={po} rooms={rooms} disabled={locked}/>;
    })}</div>
  </section>
  </>;
}
