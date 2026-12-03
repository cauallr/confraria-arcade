import type { GameId } from '@confrade/shared';

export function GameEmblem({ gameId }: { gameId: GameId }) {
  return <span className={`game-emblem ${gameId}`} aria-hidden="true">{gameId === 'twenty-one' ? <span>21</span> : <svg viewBox="0 0 80 80" fill="none"><rect x="14" y="16" width="38" height="51" rx="4" transform="rotate(-15 14 16)" fill="#c49a63" stroke="#efd8ab" strokeWidth="2"/><rect x="32" y="10" width="35" height="51" rx="4" transform="rotate(10 32 10)" fill="#74453e" stroke="#efd8ab" strokeWidth="2"/><path d="m48 24 10 13-10 13-10-13 10-13Z" fill="#dfc084"/></svg>}</span>;
}
