import type {GameModule} from '@confrade/game-core';
import type {DiscardMove,PrivateDiscardHand,PublicDiscardMatch} from '@confrade/shared';
import {createDiscard,actDiscard} from './engine.js';
import {publicDiscard,privateDiscard} from './views.js';
import type {DiscardCreation,DiscardRoster,DiscardState,RuneRandom} from './types.js';
export * from './deck.js';
export * from './engine.js';
export * from './types.js';
export * from './views.js';
export * from './rules.js';
export function createDiscardModule(random:RuneRandom):GameModule<DiscardState,DiscardMove,DiscardCreation,PublicDiscardMatch,PrivateDiscardHand[],{winnerIds:string[]},DiscardRoster> {
  return {id:'discard',minPlayers:2,maxPlayers:10,create:createDiscard,act:(s,id,a)=>actDiscard(s,id,a,random),getPublicState:publicDiscard,getPrivateState:privateDiscard,getResult:s=>s.phase==='finished'?{winnerIds:[...s.winnerIds]}:null};
}
