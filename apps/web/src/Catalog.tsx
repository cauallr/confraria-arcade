import { COMING_SOON_GAMES, GAME_CATALOG } from '@confrade/shared';
import type { GameId } from '@confrade/shared';
import { GameEmblem } from './ui/GameEmblem.js';
export function Catalog({onSelect,disabled}:{onSelect:(id:GameId)=>void;disabled:boolean}) {
  return <section className="catalog" aria-labelledby="catalog-title">
    <div className="section-heading"><div><p className="eyebrow">ESCOLHA SUA PRÓXIMA HISTÓRIA</p><h2 id="catalog-title">Seu próximo jogo começa aqui.</h2></div><p>Escolha um jogo para abrir sua sala.<br/>O apelido vem no próximo passo.</p></div>
    <div className="catalog-grid">{GAME_CATALOG.map(item=><article className={`game-card ${item.id} ${item.available?'':'coming-soon'}`} key={item.id} data-testid="catalog-game">
      <GameEmblem gameId={item.id}/><div className="game-card-copy"><span className="availability">{item.available?'Disponível para jogar':'Em breve'}</span><h3>{item.title}</h3><p>{item.subtitle}</p><span className="game-capacity">{item.playerLabel}</span></div><button onClick={()=>onSelect(item.id)} disabled={disabled||!item.available} aria-label={`Jogar ${item.title}`}>{item.available?'Criar sala':'Em breve'}</button>
    </article>)}<article className="game-card coming-soon"><span className="future-emblem" aria-hidden="true">⚔</span><div className="game-card-copy"><span className="availability">Em breve</span><h3>RPG em pixels</h3><p>Evolua seu personagem em pixel art.</p></div><button disabled>Acessar</button></article>{COMING_SOON_GAMES.map(item=><article className={`game-card coming-soon ${item.id}`} key={item.id} data-testid="coming-soon-game"><span className="future-emblem" aria-hidden="true">{item.symbol}</span><div className="game-card-copy"><span className="availability">Em breve</span><h3>{item.title}</h3><p>{item.subtitle}</p></div><button className="secondary" disabled aria-label={`${item.title} — Em breve`}>Em breve</button></article>)}</div>
  </section>;
}
