import {SettingHelp} from '../ui/SettingHelp.js';
import { useState } from 'react';
import { BASIC_POKER_SETTINGS, pokerSettingsSchema } from '@confrade/shared';
import type { PokerSettings, Room } from '@confrade/shared';
import type { RoomsModel } from '../rooms/types.js';
import './poker-lobby.css';

export default function PokerLobbyRules({ room, rooms, host, disabled }: { room: Room; rooms: RoomsModel; host: boolean; disabled: boolean }) {
  const applied = room.pokerSettings ?? BASIC_POKER_SETTINGS;
  const [settings, setSettings] = useState<PokerSettings>(applied);
  const house = settings.mode === 'house';
  const changed = JSON.stringify(settings) !== JSON.stringify(applied);
  const valid = pokerSettingsSchema.safeParse(settings).success;
  function exchange<K extends keyof PokerSettings>(key: K, value: PokerSettings[K]) {
    setSettings(previous => ({ ...previous, [key]: value }));
  }

  return <section className="poker-lobby-rules">
    <form onSubmit={event => {
      event.preventDefault();
      if (valid && changed) void rooms.command({ action: 'configure-poker', settings, expectedRoomRevision: room.revision });
    }}>
      <fieldset disabled={disabled || !host}>
        <legend>Preparar o Poker</legend>
        <div className="poker-lobby-settings">
          <SettingHelp name="Modalidade do Poker" description="No Texas Hold’em os jogadores disputam o pote entre si. No Casino Hold’em cada jogador compara a mão com a banca."><label>Modalidade do Poker<select value={settings.mode} aria-label="Modalidade do Poker" onChange={event => exchange('mode', event.target.value as PokerSettings['mode'])}>
            <option value="table">Entre jogadores · Texas Hold’em</option><option value="house">Contra a banca · Casino Hold’em</option>
          </select></label></SettingHelp>
          {house ? <>
            <SettingHelp name="Entrada por mão" description="A banca cobra essa aposta obrigatória no início de cada mão. Para continuar após o flop, o jogador paga mais duas vezes a entrada."><label>Entrada por mão (PO)<input type="number" min={1} max={10000} value={settings.ante} onChange={event => exchange('ante', Number(event.target.value))}/></label></SettingHelp>
            <SettingHelp name="Pagamento da entrada" description="Por força da mão, combinações maiores pagam mais na aposta de entrada. Com Sempre 1 para 1, o lucro de uma entrada vencedora é igual à entrada."><label>Pagamento da entrada<select value={settings.payout} onChange={event => exchange('payout', event.target.value as PokerSettings['payout'])}>
              <option value="standard">Por força da mão</option><option value="even">Sempre 1 para 1</option>
            </select></label></SettingHelp>
          </> : <>
            <SettingHelp name="Blind pequeno" description="Aposta obrigatória menor lançada antes das cartas comunitárias. O assento responsável muda a cada mão."><label>Blind pequeno (PO)<input type="number" min={1} max={10000} value={settings.smallBlind} onChange={event => exchange('smallBlind', Number(event.target.value))}/></label></SettingHelp>
            <SettingHelp name="Blind grande" description="Aposta obrigatória maior, lançada pelo assento depois do blind pequeno. Ela define o valor inicial a igualar ou aumentar."><label>Blind grande (PO)<input type="number" min={1} max={10000} value={settings.bigBlind} onChange={event => exchange('bigBlind', Number(event.target.value))}/></label></SettingHelp>
          </>}
          <SettingHelp name="Tempo por turno" description="Tempo para agir quando chega a vez. Use de 15 a 120 segundos ou 0 para desligar o relógio."><label>Tempo por turno (s)<input type="number" min={0} max={120} value={settings.turnSeconds} onChange={event => exchange('turnSeconds', Number(event.target.value))}/></label></SettingHelp>
          <SettingHelp name="Limite de mãos" description="Número de mãos por partida antes de reiniciar a contagem com os saldos restantes. Zero mantém a contagem aberta."><label>Limite de mãos<input type="number" min={0} max={50} value={settings.handLimit} onChange={event => exchange('handLimit', Number(event.target.value))}/></label></SettingHelp>
        </div>
        <p className="settings-help">{house
          ? 'A banca abre o flop. Para continuar, pague duas vezes a entrada. Cada jogador compara sua mão com a do crupiê.'
          : 'O blind pequeno e o grande são apostas obrigatórias de dois assentos antes das cartas comunitárias. O pequeno costuma ser metade do grande. Os dois passam de assento a cada mão.'}</p>
        <p className="settings-help">O limite conta quantas mãos formam uma partida. Ao atingi-lo, começa uma nova partida com os PO restantes. Use zero para manter a contagem de mãos aberta ou desligar o relógio de turno.</p>
        {host&&changed&&<p className="settings-pending" role="status">Alterações ainda não aplicadas.</p>}
        {host && <button type="submit" disabled={!changed || !valid}>Aplicar regras do Poker</button>}
        {!valid && <p role="alert">Confira os valores, o tempo e a ordem dos blinds.</p>}
      </fieldset>
    </form>
    </section>;
}
