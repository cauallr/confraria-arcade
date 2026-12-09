import { useState } from 'react';
import {twentyOneVictory,twentyOneVisibility} from '../game/twentyOneRules.js';
import { matchConfigSchema, MATCH_PRESETS } from '@confrade/shared';
import type { MatchConfig, Room } from '@confrade/shared';
import type { RoomsModel } from './types.js';

export function GameSettings({room,rooms,disabled,host}:{room:Room;rooms:RoomsModel;disabled:boolean;host:boolean}) {
  const [draft,setDraft]=useState<MatchConfig>(room.settings);
  const change=<K extends keyof MatchConfig>(key:K,value:MatchConfig[K])=>setDraft(previous=>{
    const next={...previous,[key]:value};
    if(next.mode==='competitive') next.dealer='automatic';
    if(next.scoring==='free'&&next.ending==='elimination') next.ending='manual';
    if(next.scoring!=='points'&&next.ending==='target') next.ending='manual';
    return next;
  });
  const valid=matchConfigSchema.safeParse(draft).success;
  const changed=JSON.stringify(draft)!==JSON.stringify(room.settings);
  return <form className="game-settings" onSubmit={event=>{event.preventDefault();if(valid) void rooms.command({action:'configure-game',settings:draft,expectedRoomRevision:room.revision});}}>
    <fieldset disabled={disabled||!host}><legend>Prepare o seu 21</legend>
      <label>Começar com um preset<select aria-label="Preset do 21" value={Object.entries(MATCH_PRESETS).find(([,p])=>JSON.stringify(p.config)===JSON.stringify(draft))?.[0]??'custom'} onChange={event=>{const preset=MATCH_PRESETS[event.target.value];if(preset) setDraft({...preset.config,cardVisibility:draft.cardVisibility,turnSeconds:draft.turnSeconds,...(draft.manualTwentyOne!==undefined?{manualTwentyOne:draft.manualTwentyOne}:{}),...(draft.decisionSeconds!==undefined?{decisionSeconds:draft.decisionSeconds}:{}),...(draft.bustVisibility?{bustVisibility:draft.bustVisibility}:{})});}}><option value="custom" disabled>Personalizado</option>{Object.entries(MATCH_PRESETS).map(([key,p])=><option key={key} value={key}>{p.title}</option>)}</select></label>
      <div className="settings-grid"><label>Modalidade<select value={draft.mode} onChange={e=>change('mode',e.target.value as MatchConfig['mode'])}><option value="bank">Contra a banca</option><option value="competitive">Entre jogadores</option></select></label>
      <label>Como jogar<select value={draft.scoring} onChange={e=>change('scoring',e.target.value as MatchConfig['scoring'])}><option value="free">Livre{room.tableSettings?.bets['twenty-one'].enabled?'':', sem apostas'}</option><option value="points">Por pontos{room.tableSettings?.bets['twenty-one'].enabled?'':', sem apostas'}</option><option value="gold">Gold dos personagens</option></select></label></div>
      <p className="settings-help">{draft.mode==='competitive'?'Sem banca: uma ação por participante, em círculo. Precisa de pelo menos duas pessoas/personagens.':'A banca compra até 16 e para ao chegar a 17 ou mais.'} {draft.scoring==='gold'?'Informe o gold de cada personagem abaixo. É fictício e não tem valor real.':'Não é necessário informar ou apostar gold.'}</p>
      <div className="settings-grid">{draft.mode==='competitive'&&<label>Como vencer a rodada<select aria-label="Como vencer a rodada" value={draft.victory} onChange={e=>change('victory',e.target.value as MatchConfig['victory'])}><option value="closest">Mais perto de 21, sem passar</option><option value="exact-21">Somente quem fizer 21</option></select><small>Todos concluem seus turnos antes do resultado.</small></label>}<label>Visibilidade das cartas<select aria-label="Visibilidade das cartas" value={draft.cardVisibility} onChange={e=>change('cardVisibility',e.target.value as MatchConfig['cardVisibility'])}><option value="hidden">Escondidas · somente suas mãos</option><option value="first-two">Somente as duas primeiras de cada mão</option><option value="extra">Somente as compras após as duas primeiras</option><option value="open">Abertas · todos podem ver</option></select><small>{twentyOneVisibility(draft)}</small></label><label>Revelar cartas ao final<select aria-label="Revelar cartas ao final" value={draft.revealAtEnd} onChange={e=>change('revealAtEnd',e.target.value as MatchConfig['revealAtEnd'])}><option value="never">Não revelar</option><option value="round">Ao final de cada rodada</option><option value="match">Só ao encerrar a partida · última rodada</option></select><small>Mostra todas as mãos da última rodada com seus resultados, inclusive para espectadores. Vale também ao encerrar manualmente.</small></label></div><p className="settings-help">{twentyOneVictory(draft)} {draft.mode==='competitive'?'A pede uma carta, depois B, e assim por diante. Parar ou estourar retira a mão da sequência.':''}</p>
      <div className="settings-grid">
        <label>Encerrar por<select aria-label="Encerrar por" value={draft.ending} onChange={e=>change('ending',e.target.value as MatchConfig['ending'])}><option value="manual">Decisão do anfitrião</option><option value="rounds">Quantidade de rodadas</option>{draft.scoring==='points'&&<option value="target">Primeiro a atingir a meta de pontos</option>}{draft.scoring!=='free'&&<option value="elimination">Eliminação</option>}</select></label>
        {draft.ending==='rounds'&&<label>Quantidade de rodadas<input type="number" min="1" max="50" value={draft.rounds} onChange={e=>change('rounds',Number(e.target.value))}/></label>}
        {draft.ending==='elimination'&&draft.scoring==='points'&&<label>Vidas por personagem<input type="number" min="1" max="20" value={draft.lives} onChange={e=>change('lives',Number(e.target.value))}/></label>}
        {draft.ending==='target'&&<label>Meta de pontos<input aria-label="Meta de pontos do 21" type="number" min="1" max="10000" value={draft.targetPoints} onChange={e=>change('targetPoints',Number(e.target.value))}/></label>}
      </div>
      <details><summary>Personalizar regras</summary><div className="settings-grid">
        <label>Decisão inicial para todos (segundos)<input type="number" min="0" max="30" value={draft.decisionSeconds??0} onChange={e=>change('decisionSeconds',Number(e.target.value))}/><small>Todos podem escolher a primeira jogada ao mesmo tempo. Zero desliga.</small></label>
        <label>Cartas de quem estourou<select value={draft.bustVisibility??'never'} onChange={e=>change('bustVisibility',e.target.value as MatchConfig['bustVisibility'])}><option value="never">Seguir a visibilidade normal</option><option value="optional">O jogador decide se mostra</option><option value="always">Sempre mostrar</option></select></label>
        <label>Tempo por mão (segundos)<input type="number" min="0" max="300" value={draft.turnSeconds} onChange={e=>change('turnSeconds',Number(e.target.value))}/><small>0 desliga. De 5 a 300. Ao acabar, a mão para.</small></label>
        {draft.mode==='bank'&&<label>Controle da banca<select value={draft.dealer} onChange={e=>change('dealer',e.target.value as MatchConfig['dealer'])}><option value="automatic">Automático</option><option value="manual">Anfitrião, passo a passo</option></select></label>}
        {draft.scoring==='gold'&&<label>Gold por mão<input type="number" min="2" max="10000" step="2" value={draft.stake} onChange={e=>change('stake',Number(e.target.value))}/><small>Valor par: mantém o prêmio de blackjack exato, sem arredondar.</small></label>}
        {draft.scoring==='points'&&<><label>Pontos por vitória<input type="number" min="0" max="100" value={draft.winPoints} onChange={e=>change('winPoints',Number(e.target.value))}/></label><label>Pontos por blackjack vencedor<input type="number" min="0" max="100" value={draft.blackjackPoints} onChange={e=>change('blackjackPoints',Number(e.target.value))}/></label><label>Pontos por empate<input type="number" min="0" max="100" value={draft.tiePoints} onChange={e=>change('tiePoints',Number(e.target.value))}/></label></>}
      </div><label className="rule-toggle"><input type="checkbox" checked={draft.double} onChange={e=>change('double',e.target.checked)}/><span>Permitir dobrar<small>Com duas cartas: recebe mais uma e para. Dobra o valor da mão ou seus pontos.</small></span></label><label className="rule-toggle"><input type="checkbox" checked={draft.split} onChange={e=>change('split',e.target.checked)}/><span>Permitir dividir pares<small>Ex.: 8 + 8 viram duas mãos. Máximo de duas mãos; ases recebem só uma carta.</small></span></label></details>
      {host&&<button disabled={!valid||!changed} type="submit">Aplicar regras</button>}
      {!valid&&<p role="alert">Confira os limites: rodadas 1–50, meta 1–10.000 pontos, vidas 1–20, tempo 0 ou 5–300 e valor de gold par.</p>}
      {changed&&host&&<p className="settings-help">Alterações ainda não aplicadas. O botão salva as regras para todos.</p>}
    </fieldset>
    {host&&<p className="settings-help">As regras aplicadas ficam salvas neste navegador para novas salas.</p>}
    <p className="settings-help">Blackjack é 21 nas duas primeiras cartas. Ás vale 1 ou 11. Passar de 21 perde. Visibilidade durante o jogo e revelação final seguem as escolhas do anfitrião. Sair ou desconectar desiste da rodada.</p>
  </form>;
}

export function GoldEditor({id,nickname,gold,rooms,disabled}:{id:string;nickname:string;gold:number|undefined;rooms:RoomsModel;disabled:boolean}) {
  const [value,setValue]=useState(gold===undefined?'':String(gold));
  function save() {const amount=Number(value);if(value!==''&&Number.isInteger(amount)&&amount>=0&&amount<=1_000_000_000&&amount!==gold) void rooms.command({action:'set-gold',targetId:id,gold:amount});}
  return <label className="character-gold">Gold de {nickname}<input aria-label={`Gold inicial de ${nickname}`} type="number" min="0" max="1000000000" placeholder="Informe o gold" value={value} disabled={disabled} onChange={e=>setValue(e.target.value)} onBlur={save} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}}}/></label>;
}
