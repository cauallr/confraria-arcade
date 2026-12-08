import { useState } from 'react';
import { BASIC_POKER_SETTINGS, DEFAULT_POKER_PO, pokerChipsSchema, pokerSettingsSchema } from '@confrade/shared';
import type { PokerSettings, Room } from '@confrade/shared';
import type { RoomsModel } from '../rooms/types.js';
import './poker-lobby.css';

function PokerFunds({ id, nickname, amount, rooms, disabled }: {
  id: string; nickname: string; amount: number | undefined; rooms: RoomsModel; disabled: boolean;
}) {
  const [value, setValue] = useState(String(amount ?? DEFAULT_POKER_PO));
  function save() {
    const parsed = pokerChipsSchema.safeParse(value === '' ? NaN : Number(value));
    if (parsed.success && parsed.data !== (amount ?? DEFAULT_POKER_PO)) void rooms.command({ action: 'fund-poker', playerId: id, amount: parsed.data });
  }
  return <label className="poker-fund-input"><strong>{nickname}</strong><span>
    <input type="number" min="0" max="1000000000" inputMode="numeric" aria-label={'PO de ' + nickname}
      value={value} placeholder="Definir" disabled={disabled} onChange={event => setValue(event.target.value)} onBlur={save}
      onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); } }} /><small>PO</small>
  </span></label>;
}

export default function PokerLobbyRules({ room, rooms, host, disabled }: { room: Room; rooms: RoomsModel; host: boolean; disabled: boolean }) {
  const applied = room.pokerSettings ?? BASIC_POKER_SETTINGS;
  const [settings, setSettings] = useState<PokerSettings>(applied);
  const seats = [...room.members.filter(member => member.participation === 'approved'), ...room.npcs];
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
          <label>Modalidade do Poker<select value={settings.mode} aria-label="Modalidade do Poker" onChange={event => exchange('mode', event.target.value as PokerSettings['mode'])}>
            <option value="table">Entre jogadores · Texas Hold’em</option><option value="house">Contra a banca · Casino Hold’em</option>
          </select></label>
          {house ? <>
            <label>Entrada por mão (PO)<input type="number" min={1} max={10000} value={settings.ante} onChange={event => exchange('ante', Number(event.target.value))}/></label>
            <label>Pagamento da entrada<select value={settings.payout} onChange={event => exchange('payout', event.target.value as PokerSettings['payout'])}>
              <option value="standard">Por força da mão</option><option value="even">Sempre 1 para 1</option>
            </select></label>
          </> : <>
            <label>Blind pequeno (PO)<input type="number" min={1} max={10000} value={settings.smallBlind} onChange={event => exchange('smallBlind', Number(event.target.value))}/></label>
            <label>Blind grande (PO)<input type="number" min={1} max={10000} value={settings.bigBlind} onChange={event => exchange('bigBlind', Number(event.target.value))}/></label>
          </>}
          <label>Tempo por turno (s)<input type="number" min={0} max={120} value={settings.turnSeconds} onChange={event => exchange('turnSeconds', Number(event.target.value))}/></label>
          <label>Limite de mãos<input type="number" min={0} max={50} value={settings.handLimit} onChange={event => exchange('handLimit', Number(event.target.value))}/></label>
        </div>
        <p className="settings-help">{house
          ? 'A banca abre o flop. Para continuar, pague duas vezes a entrada. Cada jogador compara sua mão com a do crupiê.'
          : 'O blind pequeno e o grande são apostas obrigatórias de dois assentos antes das cartas comunitárias. O pequeno costuma ser metade do grande. Os dois passam de assento a cada mão.'}</p>
        <p className="settings-help">O limite conta quantas mãos formam uma partida. Ao atingi-lo, começa uma nova partida com os PO restantes. Use zero para manter a contagem de mãos aberta ou desligar o relógio de turno.</p>
        {host && <button type="submit" disabled={!changed || !valid}>Aplicar regras do Poker</button>}
        {!valid && <p role="alert">Confira os valores, o tempo e a ordem dos blinds.</p>}
      </fieldset>
    </form>
    <h3>PO iniciais por assento</h3>
    <p className="settings-help">Todos começam com 200 PO virtuais. Ajuste os valores individuais se a mesa de RPG pedir.</p>
    <div className="poker-funds">{seats.map(seat => <PokerFunds
      key={seat.id + ':' + (room.pokerFunds?.[seat.id] ?? '')} nickname={seat.nickname} id={seat.id}
      rooms={rooms} amount={room.pokerFunds?.[seat.id]} disabled={disabled || !host} />)}</div>
  </section>;
}
