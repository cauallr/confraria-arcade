import {ParallelPoolLineup,emptyPoolTables} from './ParallelPoolLineup.js';
import {PoolLineup} from './PoolLineup.js';
import {SettingsNavigation} from './SettingsNavigation.js';
import {poolSizeSchema,variants,variantNames,variantRules} from '@confrade/shared';
import {SettingHelp} from '../ui/SettingHelp.js';
import {PlayerAvatar} from '../profile/PlayerAvatar.js';
import { lazy, Suspense, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { BASIC_POKER_SETTINGS, DEFAULT_POKER_PO, DEFAULT_TABLE_SETTINGS, minimumPokerStack, GAME_CATALOG, getCatalogGame } from '@confrade/shared';
import type { Room } from '@confrade/shared';
import type { RoomLobbyProps } from './types.js';
import { InvitePanel } from './InvitePanel.js';
import { Modal } from '../ui/Modal.js';
import { GameEmblem } from '../ui/GameEmblem.js';
import { GameSettings, GoldEditor } from './GameSettings.js';
import {ParticipantTools,RoomAdministration,memberRole} from './ParticipantTools.js';
import { DiscardSettings } from './DiscardSettings.js';
import {SharedTableSettings} from './SharedTableSettings.js';
import { ArcadeRules } from '../arcade/ArcadeRules.js';

const PokerLobbyRules = lazy(() => import('../poker/PokerLobbyRules.js'));
const BingoLobbyRules = lazy(() => import('../bingo/BingoLobbyRules.js'));

export function SimpleLobby({ room, rooms, connected, lanUrls }: RoomLobbyProps & { room: Room }) {
  const [tab, setTab] = useState<'players' | 'settings'>('players');
  const [invite, setInvite] = useState(false);
  const [closing, setClosing] = useState(false);
  const [npcName,setNpcName]=useState('');
  const [chosen, setChosen] = useState<string[] | null>(null);
  const host = room.hostId === rooms.participantId;
  const disabled = !connected || rooms.busy || rooms.replaced;
  const bingo = room.selectedGameId === 'bingo';
  const poker = room.selectedGameId === 'poker';
  const pokerSettings = room.pokerSettings ?? BASIC_POKER_SETTINGS;
  const [variant,setVariant]=useState<keyof typeof variantNames>('paulista');
  const [ride,setRide]=useState(false);
  const gallop=ride&&room.selectedGameId==='horse-racing';
  const arenaGame=gallop||room.selectedGameId==='pool'||room.selectedGameId==='truco';
  const arcade = room.selectedGameId === 'horse-racing' || room.selectedGameId === 'arm-wrestling' ? room.selectedGameId : null;
  const game = room.selectedGameId ? getCatalogGame(room.selectedGameId) : null;
  const cupSize=room.selectedGameId==='pool'?room.poolSize??0:0;
  const parallel=cupSize===3;
  const [manualTables,setManualTables]=useState(emptyPoolTables);
  const limit = (parallel?12:cupSize)||Math.min(room.maxPlayers, game?.maxPlayers ?? room.maxPlayers);
  const approved = [...room.members.filter((member) => member.connected && member.participation === 'approved'), ...(gallop?[]:room.npcs)];
  const tables=manualTables.map(table=>({...table,teams:table.teams.map(team=>({...team,ids:team.ids.filter(id=>approved.some(p=>p.id===id))})) as typeof table.teams}));
  const selected = parallel?tables.flatMap(t=>t.teams.flatMap(team=>team.ids)):(chosen ?? (approved.length <= limit ? approved.map((member) => member.id) : [])).filter((id) => approved.some((member) => member.id === id));
  const minimum=(parallel?2:cupSize)|| (arenaGame?2:poker?(pokerSettings.mode==='table'?2:1):bingo||arcade?1:room.selectedGameId==='discard'||room.settings.mode==='competitive'?2:1);
  const wagers=room.selectedGameId && (room.selectedGameId!=='horse-racing'||gallop)
    ? (room.tableSettings??DEFAULT_TABLE_SETTINGS).bets[room.selectedGameId] : null;
  const minimumPO=poker&&wagers?.enabled?minimumPokerStack(wagers.amount&&pokerSettings.mode==='house'?{...pokerSettings,ante:wagers.amount}:pokerSettings):!poker&&wagers?.enabled?wagers.amount:0;
  const hasPO=selected.every(id=>(room.po?.[id]??room.pokerFunds?.[id]??DEFAULT_POKER_PO)>=minimumPO);
  const compatibleBet=room.selectedGameId!=='twenty-one'||room.settings.scoring!=='gold'||!minimumPO;
  const funded=compatibleBet&&hasPO&&(arenaGame||poker||bingo||arcade||room.selectedGameId==='discard'||room.settings.scoring!=='gold'||selected.every(id=>room.characterGold[id]!==undefined&&room.characterGold[id]!>=room.settings.stake));
  const activeTables=tables.filter(t=>t.teams.some(team=>team.ids.length));
  const completeTables=activeTables.every(t=>t.teams[0].ids.length===t.teams[1].ids.length&&t.teams[0].color!==t.teams[1].color);
  const valid = (parallel?completeTables:!(arenaGame&&!gallop&&selected.length===3))&&selected.length >= minimum && selected.length <= limit && !!game?.available && funded;
  function toggle(id: string) { setChosen(selected.includes(id) ? selected.filter((value) => value !== id) : [...selected, id]); }
  function tabsKey(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowRight','ArrowLeft','Home','End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 'players' : event.key === 'End' ? 'settings' : tab === 'players' ? 'settings' : 'players';
    setTab(next);
    requestAnimationFrame(() => document.getElementById(next === 'players' ? 'players-tab' : 'settings-tab')?.focus());
  }
  return <div className="simple-lobby" data-panel={tab} data-testid="simple-lobby">
    <header className="lobby-room-header"><div><p className="eyebrow">SUA CONFRARIA ESTÁ AQUI</p><h1 id="room-title">Vamos jogar?</h1><p>Convide os amigos. O anfitrião prepara a partida.</p></div><div className="lobby-invite-actions"><div className="room-code"><span>Código da sala</span><strong data-testid="room-code">{room.code}</strong></div><button className="secondary" onClick={() => setInvite(true)}>Convidar</button></div></header>
    <div className="lobby-game-summary"><GameEmblem gameId={room.selectedGameId ?? 'twenty-one'}/><div><span className="game-availability">{game?.available ? 'Disponível para jogar' : 'Em preparação'}</span><h2>{game?.title ?? 'Escolha um jogo'}</h2><p data-testid="selected-game" role="status">{game ? `Jogo selecionado: ${game.title}` : 'Nenhum jogo selecionado'}</p></div><span className="lobby-capacity">Até {limit} {limit === 1 ? 'jogador' : 'jogadores'}</span></div>
    <div className="lobby-tabs" onKeyDown={tabsKey} role="tablist" aria-label="Opções da sala"><button role="tab" aria-selected={tab === 'players'} aria-controls="lobby-players" id="players-tab" tabIndex={tab === 'players' ? 0 : -1} onClick={() => setTab('players')}>Jogadores <span>{room.members.length}</span></button><button role="tab" aria-selected={tab === 'settings'} aria-controls="lobby-settings" id="settings-tab" tabIndex={tab === 'settings' ? 0 : -1} onClick={() => setTab('settings')}>Jogo e regras</button></div>
    <section role="tabpanel" id="lobby-players" aria-labelledby="players-tab" hidden={tab !== 'players'} className="lobby-player-panel">{room.selectedGameId==='pool'&&<section className="pool-lineup-panel" aria-labelledby="pool-lineup-title">
      <h3 id="pool-lineup-title">Mesas e equipes</h3>
      {parallel?<ParallelPoolLineup tables={tables} players={approved} locked={!host||disabled} onChange={setManualTables}/>:<>
      <p>{room.tableSettings?.order==='manual'
        ?'Marque quem joga abaixo. Arraste um jogador sobre outro para trocar as posições, inclusive a sua.'
        :'Prévia da escalação. Ative a ordem manual para escolher as duplas e os confrontos.'}</p>
      {host&&room.tableSettings?.order!=='manual'&&<button type="button" className="secondary" disabled={disabled}
        onClick={()=>void rooms.command({action:'configure-shared-table',settings:{...(room.tableSettings??DEFAULT_TABLE_SETTINGS),order:'manual'}})}>Organizar equipes manualmente</button>}
      <PoolLineup order={selected} players={approved} size={cupSize} locked={!host||disabled||room.tableSettings?.order!=='manual'} onOrder={setChosen}/></>}
    </section>}<div className="lobby-list-heading"><h3>Quem está na sala</h3><span data-testid="member-count">{room.members.length} / {room.capacity} pessoas</span></div><ul className="lobby-player-list">{room.members.map((member) => <li key={member.id} data-testid="member-row" className={`lobby-player ${member.request === 'pending' ? 'pending-player' : ''}`}><span className="lobby-monogram" aria-hidden="true"><PlayerAvatar nickname={member.nickname} avatarId={member.avatarId}/></span><div className="lobby-player-name"><strong>{member.nickname}{member.id === rooms.participantId ? ' · você' : ''}</strong><span>{memberRole(member,room)}</span>{member.request === 'pending' && <small>Aguardando aprovação</small>}{member.request === 'rejected' && <small>Participação não aprovada</small>}</div>{host && member.request === 'pending' && member.connected ? <div className="lobby-player-actions"><button disabled={disabled} aria-label={`Aprovar ${member.nickname}`} onClick={() => { void rooms.command({ action: 'decide', targetId: member.id, approve: true }); }}>Aprovar</button><button className="secondary" disabled={disabled} aria-label={`Rejeitar ${member.nickname}`} onClick={() => { void rooms.command({ action: 'decide', targetId: member.id, approve: false }); }}>Rejeitar</button></div> : host && !parallel && member.participation === 'approved' && member.connected ? <label className="roster-check"><input type="checkbox" checked={selected.includes(member.id)} onChange={() => toggle(member.id)} aria-label={`Joga nesta rodada: ${member.nickname}`} disabled={disabled}/><span>Joga</span></label> : null}<ParticipantTools member={member} room={room} rooms={rooms} disabled={disabled}/></li>)}</ul><RoomAdministration room={room} rooms={rooms} disabled={disabled}/><ul className="lobby-player-list npc-list">{room.npcs.map(npc=><li className="lobby-player" data-testid="npc-row" key={npc.id}><span className="lobby-monogram" aria-hidden="true">♟</span><div className="lobby-player-name"><strong>{npc.nickname}</strong><span>Personagem · controlado pelo anfitrião</span></div>{host&&<>{!parallel&&<label className="roster-check"><input type="checkbox" checked={selected.includes(npc.id)} onChange={()=>toggle(npc.id)} aria-label={`Joga nesta rodada: ${npc.nickname}`} disabled={disabled}/><span>Joga</span></label>}<button className="text-button" disabled={disabled} aria-label={`Remover personagem ${npc.nickname}`} onClick={()=>{void rooms.command({action:'remove-npc',targetId:npc.id});}}>Remover</button></>}</li>)}</ul>{host&&<details className="npc-tools"><summary>Personagens do anfitrião</summary>{(room.selectedGameId==='truco'||room.selectedGameId==='pool')&&<p>Para testar um duelo, adicione um personagem e mantenha vocês dois marcados em Joga. Você assume o controle do personagem na vez dele.</p>}<form className="npc-creator" onSubmit={e=>{e.preventDefault();if(npcName.trim()) {void rooms.command({action:'add-npc',nickname:npcName.trim()});setNpcName('');}}}><SettingHelp name="Personagem do anfitrião" description="Adiciona um NPC controlado manualmente pelo anfitrião. Ele ocupa uma vaga quando está escalado para jogar."><label>Personagem do anfitrião<input value={npcName} maxLength={24} placeholder="Nome do personagem" onChange={e=>setNpcName(e.target.value)}/></label></SettingHelp><button type="submit" className="secondary" disabled={disabled||!npcName.trim()||room.npcs.length>=(parallel||cupSize===12?12:10)}>Adicionar personagem</button><small>Controle manual, sem inteligência artificial. Cada personagem ocupa uma vaga.</small></form></details>}{!host && room.members.find((member) => member.id === rooms.participantId)?.request === 'approved' && <p className="lobby-note" role="status">Sua participação foi aprovada. Nenhum jogo foi iniciado.</p>}{approved.length > limit && <p className="lobby-note">O anfitrião escolhe até {limit} {limit === 1 ? 'jogador' : 'jogadores'}. Os demais assistem, sem fila automática.</p>}</section>
    <section role="tabpanel" id="lobby-settings" aria-labelledby="settings-tab" hidden={tab !== 'settings'} className="lobby-settings-panel">
    <SettingsNavigation visible={tab==='settings'}/>
    <div className="settings-content">
      <section tabIndex={-1} id="lobby-select-game" className="lobby-config-section" aria-labelledby="lobby-game-title">
        <h3 id="lobby-game-title">Jogo da sala</h3><p className="section-guidance">{host?'Escolha o jogo antes de ajustar as regras. A troca é imediata.':'O anfitrião escolhe o jogo e configura a mesa.'}</p><div className="lobby-game-options">{GAME_CATALOG.map((item) => <button className={`lobby-game-option ${room.selectedGameId === item.id ? 'chosen-game' : ''}`} key={item.id} disabled={disabled || !host || !item.available || room.selectedGameId === item.id} onClick={() => { void rooms.command({ action: 'select-game', gameId: item.id }); }} aria-label={`Selecionar ${item.title}`}><GameEmblem gameId={item.id}/><span><strong>{item.title}</strong><small>{item.available ? room.selectedGameId === item.id ? 'Selecionado' : 'Disponível' : 'Em breve'}</small></span></button>)}</div>
      </section>
      <section tabIndex={-1} id="lobby-game-rules" className="lobby-config-section" aria-labelledby="lobby-rules-title">
        <h3 id="lobby-rules-title">Regras {game?'· '+game.title:''}</h3>
        {host&&<p className="section-guidance">{bingo?'As alterações são salvas automaticamente.':poker||room.selectedGameId==='discard'||room.selectedGameId==='twenty-one'?'Confirme as mudanças no fim desta seção.':room.selectedGameId==='truco'||room.selectedGameId==='pool'||arcade==='horse-racing'?'A modalidade escolhida vale para a próxima partida.':'A modalidade depende dos participantes selecionados na aba Jogadores.'}</p>}
        {room.selectedGameId==='pool'&&<label>Modalidade da Sinuca<select value={cupSize} disabled={!host||disabled} onChange={event=>void rooms.command({action:'configure-pool',size:poolSizeSchema.parse(Number(event.target.value))})}>
          <option value={0}>Partida única · duelo ou duplas</option>
          <option value={3}>Mesas livres · até três duelos ou duplas</option>
          {[6,8,10,12].map(n=><option key={n} value={n}>Torneio · {n/2} duplas · {n} participantes</option>)}
        </select></label>}
        {parallel&&<p className="section-guidance">Monte as mesas na aba Jogadores. As partidas acontecem em paralelo. Se houver aposta, o pote é dividido entre os vencedores das mesas.</p>}
        {cupSize>0&&!parallel&&<p className="section-guidance">A entrada em PO é cobrada uma vez. {cupSize===6?'Triangular direto.':cupSize===8?'Duas semifinais e uma final.':cupSize===10?'Duas eliminatórias e uma dupla com vaga direta no triangular.':'Três eliminatórias simultâneas e um triangular final.'} No triangular, vence quem ganhar mais jogos. Menos faltas na final desempata. Persistindo o empate, o prêmio é dividido.</p>}
        {arcade==='horse-racing'&&host&&<label>Modalidade<select aria-label="Modalidade do hipódromo" value={ride?'ride':'bet'} onChange={e=>setRide(e.target.value==='ride')}><option value="bet">Aposta de cavalos</option><option value="ride">Corrida multiplayer</option></select></label>}
        {room.selectedGameId==='truco'&&host&&<label>Variante de Truco<select value={variant} onChange={e=>setVariant(variants.parse(e.target.value))}>{variants.options.map(v=><option key={v} value={v}>{variantNames[v]}</option>)}</select></label>}
        {arenaGame ? <p>{gallop?'De 2 a 10 pessoas. Toque ou use espaço por 15 segundos. Vence quem somar mais passadas válidas, até dez por segundo.':room.selectedGameId==='pool'?(cupSize?'Cada mesa reúne duas duplas. ':'2 participantes ou 4 em duplas alternadas. ')+'O anfitrião controla os NPCs. A primeira bola válida define o grupo, inclusive na saída. Acerte primeiro seu grupo e toque uma tabela ou encaçape. Falta dá branca na mão. Encaçape a oito sozinha após limpar seu grupo, em qualquer caçapa. Oito antecipada ou com falta perde.':'2 ou 4 participantes, com duplas alternadas. O anfitrião joga pelos NPCs na vez de cada um. '+(host?variantRules[variant]:'O anfitrião escolhe a variante.')}</p> : arcade ? <ArcadeRules game={arcade}/> : poker?<Suspense fallback={<p role="status">Abrindo as regras do Poker…</p>}>
          <PokerLobbyRules key={JSON.stringify(room.pokerSettings)} room={room} rooms={rooms} disabled={disabled} host={host}/>
        </Suspense>:bingo?<Suspense fallback={<p role="status">Carregando regras do Bingo…</p>}>
          <BingoLobbyRules room={room} rooms={rooms} disabled={disabled} host={host}/>
        </Suspense>:room.selectedGameId==='discard'?
          <DiscardSettings key={JSON.stringify(room.discardSettings)} room={room} rooms={rooms} disabled={disabled} host={host}/>:
          <GameSettings key={JSON.stringify(room.settings)} room={room} rooms={rooms} disabled={disabled} host={host}/>}
        {room.selectedGameId==='twenty-one'&&room.settings.scoring==='gold'&&<section className="gold-setup"><h3>Gold dos personagens</h3><p>Informe o que cada personagem já tem. Não distribuímos saldo automático. A entrada custa {room.settings.stake} gold por mão.</p>{approved.map(p=><GoldEditor key={`${p.id}:${room.characterGold[p.id]}`} id={p.id} nickname={p.nickname} gold={room.characterGold[p.id]} rooms={rooms} disabled={disabled||!host}/>)}</section>}
      </section>
      <SharedTableSettings gallop={gallop} key={room.selectedGameId+JSON.stringify(room.tableSettings)}
        room={room} rooms={rooms} host={host} disabled={disabled} players={approved} order={selected} onOrder={setChosen}
        capacity={parallel?<p>Até três mesas, com até quatro pessoas em cada.</p>:cupSize?<label>Vagas no torneio<select disabled value={cupSize}><option value={cupSize}>{cupSize} participantes</option></select></label>:<SettingHelp name="Vagas nesta mesa" description="Número máximo de participantes sentados. Quem ficar fora da escalação pode acompanhar como espectador."><label>Vagas nesta mesa<select value={limit} disabled={disabled || !host} onChange={(event) => { void rooms.command({ action: 'configure-table', maxPlayers: Number(event.target.value) }); }}>{Array.from({ length: game?.maxPlayers ?? 10 }, (_, index) => <option value={index + 1} key={index}>{index + 1} {index === 0 ? 'jogador' : 'jogadores'}</option>)}</select></label></SettingHelp>}/>
    </div></section>
    {host&&<div className="pending-settings-notice" role="status">
      <span>Há alterações pendentes. A partida usará as últimas regras e apostas confirmadas.</span>
      <button type="button" className="secondary" onClick={()=>{
        setTab('settings');
        requestAnimationFrame(()=>{
          const section=document.querySelector<HTMLElement>('#lobby-settings .lobby-config-section:has(.settings-pending)');
          section?.focus({preventScroll:true});
          section?.scrollIntoView({block:'start'});
        });
      }}>Revisar alterações</button>
    </div>}
    <footer className="lobby-launchbar"><div><strong>{host ? `${selected.length} ${selected.length === 1 ? 'jogador pronto' : 'jogadores prontos'}` : 'Aguardando o anfitrião'}</strong><span>{host ? 'Marque quem joga e inicie. Os outros podem assistir.' : 'A partida abre automaticamente quando começar.'}</span></div>{host && <button className="lobby-start-button" disabled={disabled || !valid} onClick={() => { void rooms.command({ action: 'start-round', variant,gallop,...(parallel?{poolTables:activeTables}:{}), playerIds: selected, expectedRoomRevision: room.revision }); }}>Iniciar partida</button>}</footer>
    {parallel&&!completeTables&&<p className="lobby-note">Complete os dois lados de cada mesa com a mesma quantidade de jogadores.</p>}{!cupSize&&arenaGame&&!gallop&&selected.length===3&&<p>Selecione 2 ou 4 pessoas.</p>}{!funded&&<p className="lobby-note">{!hasPO ? 'Defina PO suficientes nos assentos em Jogo e regras.' : 'Informe gold suficiente para todos os selecionados em Jogo e regras, ou escolha jogar sem apostas.'}</p>}{selected.length>limit&&<p className="lobby-note">Selecione até {limit} {limit === 1 ? 'jogador' : 'jogadores'} para começar.</p>}{selected.length<minimum&&<p className="lobby-note">Esta modalidade precisa de pelo menos {minimum} participantes.</p>}<div className="lobby-exit">{host ? <button className="text-button danger" disabled={disabled} onClick={() => setClosing(true)}>Encerrar sala</button> : <button className="text-button" disabled={disabled} onClick={() => { void rooms.command({ action: 'leave' }); }}>Sair da sala</button>}</div>
    {invite && <Modal title="Convide a confraria" onClose={() => setInvite(false)}><InvitePanel code={room.code} lanUrls={lanUrls}/></Modal>}{closing && <Modal title="Encerrar esta sala?" onClose={() => setClosing(false)}><p>Isso encerra a sala para todos.</p><button onClick={() => { setClosing(false); void rooms.command({ action: 'close' }); }}>Confirmar encerramento</button></Modal>}
  </div>;
}

