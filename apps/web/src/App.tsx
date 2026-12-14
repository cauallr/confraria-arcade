import { lazy, Suspense } from 'react';
import {PlayerProfile} from './profile/PlayerProfile.js';
import { useFoundation } from './useFoundation.js';
import { useRooms } from './useRooms.js';
import { RoomLobby } from './RoomLobby.js';
import { TableSocial } from './game/TableSocial.js';
import { HomeEntry } from './HomeEntry.js';
import { BlackjackTable } from './game/BlackjackTable.js';
import {DiscardTable} from './game/DiscardTable.js';
import {SoundButton,useSoundEffects} from './audio/useSoundEffects.js';

const ArenaTable=lazy(()=>import('./arcade/ArenaTable.js'));
const ArcadeTable = lazy(() => import('./arcade/ArcadeTable.js'));
const PokerTable = lazy(() => import('./poker/PokerTable.js'));
const BingoTable = lazy(() => import('./bingo/BingoTable.js'));

const labels = { connecting: 'Conectando…', connected: 'Conectado', disconnected: 'Desconectado' };

function Crest() {
  return <svg viewBox="0 0 80 94" fill="none" aria-hidden="true">
    <path d="M40 3 73 16v36c0 19-21 32-33 39C28 84 7 71 7 52V16L40 3Z" stroke="currentColor" strokeWidth="2" />
    <path d="m40 12 25 10v29c0 14-16 25-25 31-9-6-25-17-25-31V22l25-10Z" fill="currentColor" opacity=".08" />
    <path d="m40 24 16 10v23L40 67 24 57V34l16-10Zm0 0v22m16-12L40 46 24 34m16 12v21" stroke="currentColor" strokeWidth="2" />
    <circle cx="40" cy="37" r="2" fill="currentColor" /><circle cx="31" cy="49" r="2" fill="currentColor" /><circle cx="49" cy="49" r="2" fill="currentColor" />
  </svg>;
}

export function App() {
  const rooms = useRooms();
  const { status, ping, network, testConnection,connectionNotice,retryConnection } = useFoundation(rooms.bindSocket);
  const sound = useSoundEffects(rooms.room,rooms.participantId,status==='connected');
  const game = rooms.room?.round;
  return <TableSocial room={rooms.room} rooms={rooms} connected={status==='connected'}>{connectionNotice&&!rooms.replaced&&<div className="game-connection-notice" data-testid="connection-notice" data-state={connectionNotice.kind} role={connectionNotice.kind==='lost'?'alert':'status'}>{(rooms.room?.bingo || rooms.room?.poker || rooms.room?.horseRace || rooms.room?.armDuel) && connectionNotice.kind==='back' ? 'Conexão restabelecida. A mesa foi sincronizada.' : connectionNotice.text}{connectionNotice.kind==='lost'&&<button className="secondary" onClick={retryConnection}>Tentar novamente</button>}</div>}{rooms.room?.arena ? <Suspense fallback={<p>Preparando a mesa…</p>}><ArenaTable key={rooms.room.arena.id} a={rooms.room.arena} room={rooms.room} rooms={rooms} connected={status==='connected'} sound={sound} lanUrls={network.urls}/></Suspense> : rooms.room && (rooms.room.horseRace || rooms.room.armDuel) ? <Suspense fallback={<main className="bingo-loading" role="status">Preparando a partida…</main>}>
    <ArcadeTable key={rooms.room.id + ':' + rooms.room.selectedGameId} room={rooms.room} rooms={rooms} connected={status === 'connected'} lanUrls={network.urls} sound={sound}/>
  </Suspense> : rooms.room?.poker ? <Suspense fallback={<main className="bingo-loading" role="status">Preparando a mesa de Poker…</main>}>
    <PokerTable key={rooms.room.poker.id} room={rooms.room} poker={rooms.room.poker} rooms={rooms} connected={status === 'connected'} lanUrls={network.urls} sound={sound}/>
  </Suspense> : rooms.room?.bingo ? <Suspense fallback={<main className="bingo-loading" role="status">Preparando a mesa de Bingo…</main>}>
    <BingoTable key={rooms.room.bingo.id} room={rooms.room} round={rooms.room.bingo} rooms={rooms} connected={status === 'connected'} lanUrls={network.urls} sound={sound}/>
  </Suspense> : rooms.room?.discard?<DiscardTable key={rooms.room.id} room={rooms.room} rooms={rooms} connected={status==='connected'} lanUrls={network.urls} sound={sound}/>:rooms.room && game ? <BlackjackTable key={rooms.room.id} room={rooms.room} rooms={rooms} connected={status === 'connected'} lanUrls={network.urls} sound={sound}/> : <div className="shell">
    <header className="site-header">
      <a className="brand" href="/" aria-label="CONFRARIA ARCADE, início"><span className="brand-mark">C<span>✦</span></span><span>CONFRARIA <b>ARCADE</b></span></a>
      <div className="site-tools"><span className={`badge ${status}`} role="status" data-testid="connection-status"><i aria-hidden="true"/>{labels[status]}</span><SoundButton sound={sound}/><PlayerProfile/></div>
    </header>
    <main>

      <RoomLobby rooms={rooms} connected={status === 'connected'} lanUrls={network.urls} />
      {!rooms.room && <HomeEntry rooms={rooms} connected={status==='connected'}><section className="intro" aria-labelledby="welcome-title">
        <div className="crest"><Crest /></div>
        <p className="eyebrow">ENTRE AMIGOS, LENDAS E CARTAS</p>
        <h1 id="welcome-title">A próxima aventura<br />começa <em>à mesa.</em></h1>
        <p className="lead">Entre, reúna os amigos e escolha sua mesa.<br className="desktop-break" /> A taverna da sua confraria já está de portas abertas.</p>
        <div className="ornament" aria-hidden="true"><span />✦<span /></div>
      </section></HomeEntry>}
      {!rooms.room && <details className="connection-details"><summary>Conexão e acesso pela rede</summary><section className="foundation" aria-labelledby="connection-title">
        <div className="connection-main">
          <div className="card-heading"><span className="eyebrow">DIAGNÓSTICO DA CONEXÃO</span></div>
          <h2 id="connection-title">Tudo começa com uma conexão.</h2>
          <p>Confira o caminho entre este dispositivo e o servidor antes das próximas aventuras.</p>
          <div className="connection-actions">
            <button onClick={() => { void testConnection(); }} disabled={status !== 'connected' || ping.busy}>{ping.busy ? 'Testando…' : 'Testar conexão'}<span aria-hidden="true">✦</span></button>
            <div className="ping-result" role="status" data-testid="ping-result">{ping.error ?? (ping.latency !== null ? `Resposta recebida · ${ping.latency} ms` : 'Pronto para testar a conexão')}</div>
          </div>
          {status === 'disconnected' && <p className="connection-hint">{rooms.replaced ? 'Esta sessão está em outra aba.' : 'Servidor indisponível. Tentando reconectar automaticamente.'}</p>}
        </div>
        <aside className="network" aria-labelledby="lan-title">
          <span className="small-icon" aria-hidden="true">⌘</span><h3 id="lan-title">Na mesma rede</h3>
          <p>Abra um destes endereços em outro dispositivo conectado ao mesmo Wi-Fi ou cabo.</p>
          {network.urls.length > 0 ? <ul>{network.urls.map((url) => <li key={url}><a href={url}>{url}</a></li>)}</ul> : <p className="network-empty">{network.unavailable ? 'Não foi possível consultar a rede. Confira o terminal do servidor.' : 'Os endereços disponíveis também aparecem no terminal do servidor.'}</p>}
          <span className="network-note">Use o IP do computador servidor.</span>
        </aside>
      </section></details>}
      {!rooms.room && <p className="scope-note">Sem cadastro. Com amigos. As melhores histórias começam juntos.</p>}
    </main>
    {!rooms.room && <footer><span>CONFRARIA ARCADE</span><span>Feito para reunir a mesa.</span><span>SUA CONFRARIA ONLINE</span></footer>}
  </div>}</TableSocial>;
}

