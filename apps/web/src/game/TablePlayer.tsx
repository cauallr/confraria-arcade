import type { CSSProperties } from 'react';
import playerArt from '../assets/table-player.webp';

const tones = [0, 30, -22, 95, 172, -55, 205, 65, 130, -100];
const angles = { left: -12, center: 0, right: 12 };

export function TablePlayer({ index = 0, facing = 'center' }: { index?: number; facing?: keyof typeof angles }) {
  return <img className="table-player" src={playerArt} width={96} height={96} alt="" draggable={false}
    style={{ '--player-facing': angles[facing] + 'deg', '--player-tone': tones[index % tones.length] + 'deg' } as CSSProperties}/>;
}
