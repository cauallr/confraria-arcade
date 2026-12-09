import { test, expect } from '@playwright/test';
import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import { randomUUID } from 'node:crypto';
import type { ClientToServerEvents, RoomInput, RoomResponse, ServerToClientEvents } from '@confrade/shared';

test('dez jogadores ficam nas bordas, sem assentos sobre o centro do feltro', async ({ page, baseURL,isMobile }) => {
  const clients: Socket<ServerToClientEvents,ClientToServerEvents>[] = [];
  try {
    await page.goto('/'); await expect(page.getByTestId('connection-status')).toHaveText('Conectado');
    await page.getByRole('button', { name: 'Jogar 21', exact: true }).click(); await page.getByRole('textbox', { name: 'Seu apelido' }).fill('Mestre');
    await page.getByRole('button', { name: 'Criar sala', exact: true }).click();
    const code = (await page.getByTestId('room-code').innerText()).trim();
    for (let index = 0; index < 9; index += 1) {
      const client: typeof clients[number] = io(baseURL!, { transports: ['websocket'], autoConnect: false, forceNew: true, reconnection: false });
      clients.push(client);
      await new Promise<void>((resolve,reject) => { client.once('session:ready',()=>resolve()); client.once('connect_error',reject); client.connect(); });
      const command: RoomInput = { action: 'join', code, nickname: `Confrade ${index + 1}` };
      const joined: RoomResponse = await client.timeout(3000).emitWithAck('room:command', { ...command, requestId: randomUUID() });
      expect(joined.ok).toBe(true);
      await page.getByRole('button', { name: `Aprovar Confrade ${index + 1}`, exact: true }).click();
    }
    await page.getByRole('button', { name: 'Iniciar partida', exact: true }).click();
    await expect(page.getByTestId('player-seat')).toHaveCount(9);
    const layout = await page.locator('.game-playfield').evaluate((stage) => {
      const area = stage.getBoundingClientRect();
      const seats = Array.from(stage.querySelectorAll('[data-testid="player-seat"]')).map((seat) => {
        const rect = seat.getBoundingClientRect();
        return { x: (rect.x+rect.width/2-area.x)/area.width, left:rect.left-area.left,right:rect.right-area.left,top:rect.top-area.top,bottom:rect.bottom-area.top };
      });
      const viewer = stage.querySelector('[data-testid="viewer-seat"]')!.getBoundingClientRect();
      const cards=stage.querySelector('.own-cards')!.getBoundingClientRect();
      const handBesideViewer=viewer.right<cards.left&&cards.left-viewer.right<60&&viewer.bottom>cards.top&&viewer.top<cards.bottom;
      return {width:area.width,height:area.height,seats,handBesideViewer,perspective:getComputedStyle(stage.querySelector('[data-testid="table-surface"]')!).transform};
    });
    expect(layout.seats.every((seat) => seat.x<.26 || seat.x>.74)).toBe(true);
    expect(layout.seats.every((seat) => seat.left>=0 && seat.right<=layout.width && seat.top>=0 && seat.bottom<=layout.height)).toBe(true);
    if(!isMobile){expect(layout.handBesideViewer).toBe(true);}
    else {await expect(page.getByTestId('viewer-seat')).toBeInViewport({ratio:1});}
    const controls=await page.getByTestId('game-controls').boundingBox();const hand=await page.getByTestId('own-hand').boundingBox();expect(hand!.y+hand!.height).toBeLessThanOrEqual(controls!.y);
    expect(layout.perspective).toMatch(/^matrix3d/);
    expect(await page.locator('.own-cards .animated-card').first().evaluate((card) => getComputedStyle(card).animationName)).toBe('card-arrive');
    for (let first=0;first<layout.seats.length;first+=1) for(let second=first+1;second<layout.seats.length;second+=1) {
      const a=layout.seats[first]!;const b=layout.seats[second]!;
      const overlap=a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top;
      expect(overlap, JSON.stringify({ a,b,stageWidth:layout.width,stageHeight:layout.height })).toBe(false);
    }
  } finally { clients.forEach((client)=>client.disconnect()); }
});
