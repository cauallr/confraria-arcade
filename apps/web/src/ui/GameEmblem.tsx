import type { GameId } from '@confrade/shared';
import cage from '../assets/bingo-cage.webp';
import '../bingo/bingo-lobby.css';

export function GameEmblem({ gameId }: { gameId: GameId }) {
  if(gameId==='truco'||gameId==='pool') return <span className="game-emblem poker" aria-hidden="true"><span>{gameId==='truco'?'♣':'❽'}</span></span>;
  if (gameId === 'horse-racing') return <span className="game-emblem racing-emblem" aria-hidden="true"><span>♞</span></span>;
  if (gameId === 'arm-wrestling') return <span className="game-emblem arm-emblem" aria-hidden="true"><span>✊</span></span>;
  if (gameId === 'poker') return <span className="game-emblem poker" aria-hidden="true"><span>♠</span></span>;
  if (gameId === 'bingo') return <span className="game-emblem bingo" aria-hidden="true"><img src={cage} alt="" /></span>;
  return <span className={`game-emblem ${gameId}`} aria-hidden="true">{gameId === 'twenty-one' ? <span>21</span> : <svg viewBox="0 0 80 80" fill="none"><rect x="14" y="16" width="38" height="51" rx="4" transform="rotate(-15 14 16)" fill="#c49a63" stroke="#efd8ab" strokeWidth="2"/><rect x="32" y="10" width="35" height="51" rx="4" transform="rotate(10 32 10)" fill="#74453e" stroke="#efd8ab" strokeWidth="2"/><path d="m48 24 10 13-10 13-10-13 10-13Z" fill="#dfc084"/></svg>}</span>;
}
