import { describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { act, blackjack, createDeck, createRound, getPrivateState, getPublicState, score } from '@confrade/game-21';
import { shuffle } from '@confrade/game-core';
import type { Card } from '@confrade/shared';
import { orderedDeck } from '../fixtures/cards.js';

const players = [{ id: randomUUID(), nickname: 'Bardo' }, { id: randomUUID(), nickname: 'Mago' }];
function round(prefix: Card['rank'][], count = 1) { return createRound({ id: randomUUID(), number: 1, deck: orderedDeck(prefix) }, players.slice(0, count)); }
describe('baralho e pontuação', () => {
  it('cria 52 cartas únicas e embaralha sem modificar a entrada', () => {
    const deck = createDeck(); const copy = structuredClone(deck);
    expect(new Set(deck.map((card) => `${card.suit}:${card.rank}`)).size).toBe(52);
    const shuffled = shuffle(deck, () => 0);
    expect(shuffled).not.toEqual(deck); expect(deck).toEqual(copy);
    expect(new Set(shuffled.map((card) => `${card.suit}:${card.rank}`)).size).toBe(52);
    expect(() => shuffle(deck, () => 99)).toThrow('Invalid random index');
  });
  it.each([
    [['A','K'],21,true,true], [['A','A','9'],21,true,false], [['A','A','A','8'],21,true,false],
    [['A','A','A','A','K'],14,false,false], [['10','Q','3'],23,false,false],
  ] as const)('avalia ases e blackjack %j', (ranks, total, soft, natural) => {
    expect(score(ranks.map((rank) => ({ rank, suit: 'hearts' })))).toMatchObject({ total, soft, blackjack: natural });
  });
});
describe('rodada Blackjack autoritativa', () => {
  it('distribui duas cartas por pessoa e não revela mãos ou carta oculta', () => {
    const state = round(['10','9','10','7','7','7','4'], 2);
    const view = getPublicState(state);
    expect(view.players.map((player) => player.cardCount)).toEqual([2,2]);
    expect(view.dealer.cards).toHaveLength(1); expect(view.dealer.hiddenCount).toBe(1); expect(view.dealer.total).toBeNull();
    expect(Object.keys(view.players[0]!)).not.toContain('cards');
    expect(getPrivateState(state, randomUUID())).toBeNull();
    expect(getPrivateState(state, players[0]!.id)?.cards).not.toEqual(getPrivateState(state, players[1]!.id)?.cards);
    expect(Object.keys(view)).not.toContain('deck');
  });
  it('ordena turnos, pede carta, para e resolve resultado sem mutar estado anterior', () => {
    const initial = round(['10','9','10','7','7','7','4'], 2); const original = structuredClone(initial);
    expect(() => act(initial, players[1]!.id, 'stand')).toThrow('NOT_YOUR_TURN');
    expect(() => act(initial, randomUUID(), 'hit')).toThrow('NOT_A_PLAYER');
    const next = act(initial, players[0]!.id, 'hit');
    expect(initial).toEqual(original);
    expect(next.currentPlayerId).toBe(players[1]!.id); expect(score(next.players[0]!.cards).total).toBe(21);
    const finished = act(next, players[1]!.id, 'stand');
    expect(finished.phase).toBe('finished'); expect(finished.players.map((player) => player.result)).toEqual(['win','loss']);
    expect(getPublicState(finished).dealer.total).toBe(17);
    expect(() => act(finished, players[0]!.id, 'hit')).toThrow('ROUND_NOT_PLAYING');
    expect(blackjack.getResult(finished)).toEqual({ [players[0]!.id]: 'win', [players[1]!.id]: 'loss' });
  });
  it('projeções públicas e privadas não permitem alterar o estado interno', () => {
    const initial = round(['10','9','10','7','7','7','4'], 2);
    const original = structuredClone(initial);
    const publicView = getPublicState(initial);
    const privateView = getPrivateState(initial, players[0]!.id)!;
    publicView.dealer.cards[0]!.rank = 'A';
    publicView.players[0]!.nickname = 'Alterado';
    privateView.cards[0]!.rank = 'A';
    privateView.cards.length = 0;
    expect(initial).toEqual(original);
    expect(getPrivateState(initial, players[1]!.id)?.cards).toEqual(original.players[1]!.cards);
  });
  it('falha de compra não consome cartas nem altera mão ou revisão anterior', () => {
    const initial = createRound({ id: randomUUID(), number: 1, deck: [
      { rank: '2', suit: 'clubs' }, { rank: '9', suit: 'clubs' },
      { rank: '3', suit: 'clubs' }, { rank: '8', suit: 'clubs' },
    ] }, players.slice(0, 1));
    const original = structuredClone(initial);
    expect(() => act(initial, players[0]!.id, 'hit')).toThrow('DECK_EXHAUSTED');
    expect(initial).toEqual(original);
  });
  it('dealer para em soft 17', () => {
    const state = act(round(['10','A','8','6']), players[0]!.id, 'stand');
    expect(state.dealer).toHaveLength(2); expect(score(state.dealer)).toMatchObject({ total: 17, soft: true }); expect(state.players[0]!.result).toBe('win');
  });
  it('blackjacks naturais empatam e terminam sem exigir ação', () => {
    const state = round(['A','A','K','Q']); expect(state.phase).toBe('finished'); expect(state.players[0]!.result).toBe('push');
  });
  it('blackjack natural vence um 21 de três cartas', () => {
    const state = round(['A','9','K','7','5']); expect(state.phase).toBe('finished'); expect(state.dealer).toHaveLength(3); expect(state.players[0]!.result).toBe('win');
  });
  it('empate de totais é push', () => { expect(act(round(['10','10','8','8']), players[0]!.id, 'stand').players[0]!.result).toBe('push'); });
  it('estouro perde mesmo se o dealer não jogar', () => {
    const state = act(round(['K','9','Q','8','5']), players[0]!.id, 'hit'); expect(state.players[0]!.status).toBe('bust'); expect(state.players[0]!.result).toBe('loss');
  });
  it('desistência avança a vez e não permite recuperar a mão corrente', () => {
    const initial = round(['10','9','10','7','7','7','4'], 2);
    const state = act(initial, players[0]!.id, 'withdraw');
    expect(state.currentPlayerId).toBe(players[1]!.id); expect(getPrivateState(state, players[0]!.id)).toBeNull();
    const finished = act(state, players[1]!.id, 'stand'); expect(finished.players[0]!.result).toBe('loss');
  });
  it('suporta 10 humanos, conserva todas as cartas e encerra', () => {
    let state = createRound({ id: randomUUID(), number: 1, deck: createDeck() }, Array.from({ length: 10 }, (_, index) => ({ id: randomUUID(), nickname: `Pessoa ${index}` })));
    while (state.phase === 'playing') state = act(state, state.currentPlayerId!, 'stand');
    expect(state.players).toHaveLength(10);
    const all = [...state.deck,...state.dealer,...state.players.flatMap((player) => player.cards)];
    expect(all).toHaveLength(52); expect(new Set(all.map((card) => `${card.rank}:${card.suit}`)).size).toBe(52);
    expect(getPublicState(state).players.every((player) => !('cards' in player))).toBe(true);
  });
});
