import { useEffect, useState } from 'react';
import type { ArcadeSeat, Room } from '@confrade/shared';

export function controlsSeat(room: Room, participantId: string | null, seat: ArcadeSeat, botId?: string | null) {
  return !seat.withdrawn && seat.id !== botId && (seat.kind === 'human' ? seat.id === participantId
    : room.npcs.some(npc => npc.id === seat.id && npc.controllerId === participantId));
}

export function useArcadeCountdown(deadline: number | null, flow: Room['flow'], interval: number) {
  const source = flow?.serverTime ?? 0;
  const pausedAt = flow?.pausedAt ?? null;
  const initial = deadline === null ? 0 : Math.max(0, deadline - (pausedAt ?? source));
  const [sample, setSample] = useState<{ deadline: number; source: number; left: number }>();
  useEffect(() => {
    if (deadline === null || pausedAt !== null) return;
    const start = performance.now();
    const timer = window.setInterval(() => {
      setSample({ deadline, source, left: Math.max(0, initial - (performance.now() - start)) });
    }, interval);
    return () => window.clearInterval(timer);
  }, [deadline, initial, interval, pausedAt, source]);
  return pausedAt === null && sample?.deadline === deadline && sample.source === source ? sample.left : initial;
}
