export interface GamePlayer { id: string; nickname: string }
export interface GameModule<State, Action, Config, Public, Private, Result, Player extends GamePlayer=GamePlayer> {
  id: string; minPlayers: number; maxPlayers: number;
  create(config: Config, players: readonly Player[]): State;
  act(state: State, actorId: string, action: Action): State;
  getPublicState(state: State): Public;
  getPrivateState(state: State, viewerId: string): Private | null;
  getResult(state: State): Result | null;
}
export function shuffle<T>(items: readonly T[], randomIndex: (upperExclusive: number) => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = randomIndex(index + 1);
    if (!Number.isInteger(target) || target < 0 || target > index) throw new Error('Invalid random index');
    [result[index], result[target]] = [result[target]!, result[index]!];
  }
  return result;
}
