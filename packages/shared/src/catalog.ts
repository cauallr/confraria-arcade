import { z } from 'zod';

export const gameIdSchema = z.enum(['twenty-one', 'discard', 'bingo', 'poker', 'horse-racing', 'arm-wrestling','truco','pool']);
export type GameId = z.infer<typeof gameIdSchema>;
export interface CatalogGame {
  id: GameId; title: string; subtitle: string; description: string;
  playerLabel: string; maxPlayers: number; delivery?: 4 | 6; available: boolean;
}
export const GAME_CATALOG: readonly CatalogGame[] = [
  {id:'truco',title:'Truco',subtitle:'Paulista · Mineiro · Gaudério',description:'Duelos ou duplas. Blefe e aumente o valor da mão.',playerLabel:'2 ou 4 · torneio até 12',maxPlayers:4,available:true},
  {id:'pool',title:'Sinuca',subtitle:'Bola 8',description:'Limpe seu grupo e encaçape a oito.',playerLabel:'2 a 12 jogadores · até 3 mesas',maxPlayers:4,available:true},
  { id: 'twenty-one', title: '21', subtitle: 'Entre a sorte e a ousadia', description: 'Blackjack contra o dealer: peça cartas, pare na hora certa e tente chegar perto de 21.', playerLabel: '1 a 10 jogadores', maxPlayers: 10, delivery: 4, available: true },
  { id: 'discard', title: 'Última Runa', subtitle: 'Inspirado em UNO. Com alma de confraria.', description: 'Cores, números e reviravoltas em nosso jogo autoral de descarte inspirado em UNO.', playerLabel: '2 a 10 jogadores', maxPlayers: 10, delivery: 6, available: true },
  { id: 'bingo', title: 'Bingo', subtitle: 'A próxima bola pode ser a sua.', description: 'Marque sua cartela a cada sorteio. Complete uma linha, depois dispute a cartela cheia.', playerLabel: '1 a 10 jogadores', maxPlayers: 10, available: true },
  { id: 'poker', title: 'Poker', subtitle: 'Aposte em PO e leia a mesa.', description: 'Texas Hold’em entre jogadores ou Casino Hold’em contra o crupiê da Confraria.', playerLabel: '1 a 10 jogadores', maxPlayers: 10, available: true },
  { id: 'horse-racing', title: 'Aposta de cavalo', subtitle: 'Escolha seu favorito. Torça até a chegada.', description: 'Compare quinze cavalos, confirme sua aposta em PO e acompanhe a corrida até a chegada.', playerLabel: '1 a 10 jogadores', maxPlayers: 10, available: true },
  { id: 'arm-wrestling', title: 'Queda de braço', subtitle: 'Duelos rápidos em mata-mata.', description: 'Reaja aos desafios e avance pela chave até a final. Jogue sozinho contra o ferreiro ou monte um torneio.', playerLabel: '1 a 10 jogadores', maxPlayers: 10, available: true },
];
export const COMING_SOON_GAMES = [
  { id:'ludo',title:'Ludo',symbol:'⚄',subtitle:'Dados, caminhos e encontros pelo tabuleiro.' },
  { id:'gartic',title:'Gartic',symbol:'✎',subtitle:'Desenhos, palpites e risadas entre amigos.' },

  { id:'target-shooting',title:'Tiro ao alvo',symbol:'◎',subtitle:'Mire com calma. Acerte no centro.' },
  { id:'archery',title:'Arco e flecha',symbol:'🏹',subtitle:'Concentre-se e solte a próxima flecha.' },
  { id:'puzzle',title:'Quebra-cabeça',symbol:'✣',subtitle:'Cada peça encontra seu lugar.' },
] as const;
export function getCatalogGame(id: GameId): CatalogGame { return GAME_CATALOG.find((game) => game.id === id)!; }
