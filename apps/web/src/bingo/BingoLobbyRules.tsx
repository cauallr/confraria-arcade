import {SettingHelp} from '../ui/SettingHelp.js';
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
      <SettingHelp name="Prêmios da rodada" description="Quina e cartela cheia entrega o prêmio da quina primeiro e continua o sorteio para a cartela cheia. Escolha Só quina ou Só cartela cheia para usar um único objetivo."><label>Prêmios da rodada
        <select value={settings.mode} disabled={disabled || !host} onChange={event => update('mode', event.target.value)}>
          <option value="line-full">Quina e cartela cheia</option>
          <option value="line">Só quina</option>
          <option value="full">Só cartela cheia</option>
        </select>
      </label></SettingHelp>
      {settings.mode !== 'full' && <SettingHelp name="O que vale como quina" description="Em Linha, coluna ou diagonal, cinco casas marcadas em qualquer direção indicada valem quina. Em Só linha horizontal, apenas filas horizontais valem."><label>O que vale como quina
        <select value={settings.linePattern} disabled={disabled || !host} onChange={event => update('linePattern', event.target.value)}>
          <option value="any">Linha, coluna ou diagonal</option>
          <option value="horizontal">Só linha horizontal</option>
        </select>
      </label></SettingHelp>}
      <SettingHelp name="Cartelas padrão" description="Quantidade entregue a quem estiver com Padrão em Cartelas por participante. O anfitrião pode definir de 1 a 4 para cada pessoa."><label>Cartelas padrão
        <select value={settings.cardsPerPlayer} disabled={disabled || !host} onChange={event => update('cardsPerPlayer', Number(event.target.value))}>
          {BINGO_CARD_COUNTS.map(count => <option key={count} value={count}>{count === 1 ? '1 cartela' : count + ' cartelas'}</option>)}
        </select>
      </label></SettingHelp>
      <SettingHelp name="Visibilidade das cartelas" description="Privadas mostra as cartelas só para seus donos e para quem controla seus próprios NPCs. Abertas deixa toda a sala consultar as cartelas."><label>Visibilidade das cartelas
        <select value={settings.visibility} disabled={disabled || !host} onChange={event => update('visibility', event.target.value)}>
          <option value="private">Privadas · cada jogador vê as suas</option>
          <option value="public">Abertas · visíveis para toda a sala</option>
        </select>
      </label></SettingHelp>
      <SettingHelp name="Ritmo do sorteio" description="Intervalo inicial em segundos entre uma bola e a próxima. Ritmo crescente pode reduzir esse intervalo durante a partida."><label>Ritmo do sorteio
        <select value={settings.seconds} disabled={disabled || !host} onChange={event => update('seconds', Number(event.target.value))}>
          {BINGO_PACES.map(seconds => <option key={seconds} value={seconds}>{seconds} segundos por bola</option>)}
        </select>
      </label></SettingHelp>
    </div>
    <fieldset className="bingo-room-options">
      <legend>Avisos e ritmo</legend>
      <SettingHelp name="Destacar a bola atual na cartela" description="Realça a casa da bola que acabou de sair quando ela está na sua cartela e ainda precisa ser marcada."><label><input type="checkbox" checked={settings.hintCurrent} disabled={disabled || !host}
        onChange={event => update('hintCurrent', event.target.checked)} />Destacar a bola atual na cartela</label></SettingHelp>
      <SettingHelp name="Avisar sobre bolas anteriores" description="Realça casas de bolas que já apareceram e ainda estão desmarcadas na sua cartela."><label><input type="checkbox" checked={settings.hintMissed} disabled={disabled || !host}
        onChange={event => update('hintMissed', event.target.checked)} />Avisar sobre bolas anteriores por marcar</label></SettingHelp>
      <SettingHelp name="Ritmo crescente" description="Reduz o intervalo entre bolas depois da 15ª e da 30ª, até o mínimo de 3 segundos."><label><input type="checkbox" checked={settings.accelerate} disabled={disabled || !host}
        onChange={event => update('accelerate', event.target.checked)} />Ritmo crescente</label></SettingHelp>
      <p>No ritmo crescente, o intervalo diminui após a 15ª e a 30ª bola, até o mínimo de 3 segundos.</p>
    </fieldset>
    <section className="bingo-assignments" aria-labelledby="bingo-assignments-title">
      <h3 id="bingo-assignments-title">Cartelas por participante</h3>
      <ul>{players.map(player => <li key={player.id}>
        <PlayerAvatar nickname={player.nickname} avatarId={player.avatarId} />
        <div className="bingo-assignment-info"><strong>{player.nickname}</strong>{player.npc && <SettingHelp name="Automarcar NPC" description="O jogo marca automaticamente as bolas que saíram nas cartelas deste NPC. Jogadores humanos continuam marcando suas próprias cartelas."><label className="bingo-npc-auto">
          <input type="checkbox" aria-label={'Automarcar para ' + player.nickname}
            checked={room.bingoAutoNpcs?.includes(player.id) ?? false} disabled={disabled || !host}
            onChange={event => { void rooms.command({
              action: 'configure-bingo-npc', npcId: player.id, autoMark: event.target.checked, expectedRoomRevision: room.revision,
            }); }} /> Automarcar NPC
        </label></SettingHelp>}</div>
        <SettingHelp name={'Cartelas de '+player.nickname} description="Define quantas cartelas este participante recebe. Padrão usa a quantidade geral da sala."><select disabled={disabled || !host} aria-label={'Cartelas de ' + player.nickname}
          value={room.bingoCardCounts?.[player.id] ?? ''} onChange={event => assign(player.id, event.target.value)}>
          <option value="">Padrão ({settings.cardsPerPlayer})</option>
          {BINGO_CARD_COUNTS.map(count => <option key={count} value={count}>{count === 1 ? '1 cartela' : count + ' cartelas'}</option>)}
        </select></SettingHelp>
      </li>)}</ul>
    </section>
  </section>;
}
