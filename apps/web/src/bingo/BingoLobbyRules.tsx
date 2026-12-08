import { BASIC_BINGO_SETTINGS, BINGO_CARD_COUNTS, BINGO_PACES, bingoCardCountSchema, bingoSettingsSchema } from '@confrade/shared';
import type { Room } from '@confrade/shared';
import { PlayerAvatar } from '../profile/PlayerAvatar.js';
import type { RoomsModel } from '../rooms/types.js';

export default function BingoLobbyRules({ room, rooms, disabled, host }: { room: Room; rooms: RoomsModel; disabled: boolean; host: boolean }) {
  const settings = room.bingoSettings ?? BASIC_BINGO_SETTINGS;
  const players = [
    ...room.members.filter(player => player.participation === 'approved').map(player => ({ ...player, npc: false })),
    ...room.npcs.map(player => ({ ...player, avatarId: null, npc: true })),
  ];
  function update(key: keyof typeof settings, value: string | number | boolean) {
    const next = bingoSettingsSchema.safeParse({ ...settings, [key]: value });
    if (next.success) void rooms.command({ action: 'configure-bingo', settings: next.data, expectedRoomRevision: room.revision });
  }
  function assign(playerId: string, value: string) {
    const count = bingoCardCountSchema.nullable().safeParse(value === '' ? null : Number(value));
    if (count.success) void rooms.command({ action: 'configure-bingo-cards', playerId, count: count.data, expectedRoomRevision: room.revision });
  }
  return <section className="bingo-lobby-rules">
    <h3>Regras do Bingo</h3>
    <div className="lobby-rules">
      <label>Prêmios da rodada
        <select value={settings.mode} disabled={disabled || !host} onChange={event => update('mode', event.target.value)}>
          <option value="line-full">Quina e cartela cheia</option>
          <option value="line">Só quina</option>
          <option value="full">Só cartela cheia</option>
        </select>
      </label>
      {settings.mode !== 'full' && <label>O que vale como quina
        <select value={settings.linePattern} disabled={disabled || !host} onChange={event => update('linePattern', event.target.value)}>
          <option value="any">Linha, coluna ou diagonal</option>
          <option value="horizontal">Só linha horizontal</option>
        </select>
      </label>}
      <label>Cartelas padrão
        <select value={settings.cardsPerPlayer} disabled={disabled || !host} onChange={event => update('cardsPerPlayer', Number(event.target.value))}>
          {BINGO_CARD_COUNTS.map(count => <option key={count} value={count}>{count === 1 ? '1 cartela' : count + ' cartelas'}</option>)}
        </select>
      </label>
      <label>Visibilidade das cartelas
        <select value={settings.visibility} disabled={disabled || !host} onChange={event => update('visibility', event.target.value)}>
          <option value="private">Privadas · cada jogador vê as suas</option>
          <option value="public">Abertas · visíveis para toda a sala</option>
        </select>
      </label>
      <label>Ritmo do sorteio
        <select value={settings.seconds} disabled={disabled || !host} onChange={event => update('seconds', Number(event.target.value))}>
          {BINGO_PACES.map(seconds => <option key={seconds} value={seconds}>{seconds} segundos por bola</option>)}
        </select>
      </label>
    </div>
    <fieldset className="bingo-room-options">
      <legend>Avisos e ritmo</legend>
      <label><input type="checkbox" checked={settings.hintCurrent} disabled={disabled || !host}
        onChange={event => update('hintCurrent', event.target.checked)} />Destacar a bola atual na cartela</label>
      <label><input type="checkbox" checked={settings.hintMissed} disabled={disabled || !host}
        onChange={event => update('hintMissed', event.target.checked)} />Avisar sobre bolas anteriores por marcar</label>
      <label><input type="checkbox" checked={settings.accelerate} disabled={disabled || !host}
        onChange={event => update('accelerate', event.target.checked)} />Ritmo crescente</label>
      <p>No ritmo crescente, o intervalo diminui após a 15ª e a 30ª bola, até o mínimo de 3 segundos.</p>
    </fieldset>
    <section className="bingo-assignments" aria-labelledby="bingo-assignments-title">
      <h3 id="bingo-assignments-title">Cartelas por participante</h3>
      <ul>{players.map(player => <li key={player.id}>
        <PlayerAvatar nickname={player.nickname} avatarId={player.avatarId} />
        <span><strong>{player.nickname}</strong>{player.npc && <label className="bingo-npc-auto">
          <input type="checkbox" aria-label={'Automarcar para ' + player.nickname}
            checked={room.bingoAutoNpcs?.includes(player.id) ?? false} disabled={disabled || !host}
            onChange={event => { void rooms.command({
              action: 'configure-bingo-npc', npcId: player.id, autoMark: event.target.checked, expectedRoomRevision: room.revision,
            }); }} /> Automarcar NPC
        </label>}</span>
        <select disabled={disabled || !host} aria-label={'Cartelas de ' + player.nickname}
          value={room.bingoCardCounts?.[player.id] ?? ''} onChange={event => assign(player.id, event.target.value)}>
          <option value="">Padrão ({settings.cardsPerPlayer})</option>
          {BINGO_CARD_COUNTS.map(count => <option key={count} value={count}>{count === 1 ? '1 cartela' : count + ' cartelas'}</option>)}
        </select>
      </li>)}</ul>
    </section>
  </section>;
}
