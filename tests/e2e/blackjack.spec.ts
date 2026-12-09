import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import {useFixedTable} from './table-fixtures.js';

async function create(page: Page) {await useFixedTable(page);
  await page.goto('/'); await expect(page.getByTestId('connection-status')).toHaveText('Conectado');
  await page.getByRole('button', { name: 'Jogar 21', exact: true }).click(); await page.getByRole('textbox', { name: 'Seu apelido' }).fill('Mestre'); await page.getByRole('button', { name: 'Criar sala', exact: true }).click();
  return (await page.getByTestId('room-code').innerText()).trim();
}
test('dois clientes jogam, mesa ocupa a tela toda e detalhes são retráteis', async ({ page: host, browser, baseURL, isMobile }) => {
  const guestContext = await browser.newContext({ viewport: isMobile ? { width: 915, height: 412 } : { width: 1280, height: 800 }, hasTouch: isMobile });
  const spectatorContext = await browser.newContext();
  const guest = await guestContext.newPage(); const spectator = await spectatorContext.newPage();
  try {
    const code = await create(host);
    for (const [page, name] of [[guest,'Bardo'],[spectator,'Observador']] as const) {
      await page.goto(`${baseURL}/?room=${code}`); await expect(page.getByTestId('connection-status')).toHaveText('Conectado');
      await page.getByRole('textbox', { name: 'Seu apelido' }).fill(name); await page.getByRole('button', { name: 'Entrar na sala', exact: true }).click();
    }
    await host.getByRole('button', { name: 'Aprovar Bardo' }).click();
    await host.getByRole('button', { name: 'Iniciar partida', exact: true }).click();
    await expect(host.getByTestId('blackjack-screen')).toBeVisible(); await expect(guest.getByTestId('blackjack-screen')).toBeVisible();
    expect(await host.locator('.site-header').count()).toBe(0); expect(await host.locator('.catalog').count()).toBe(0); expect(await host.locator('.foundation').count()).toBe(0);
    expect(await host.evaluate(() => { const rect = document.querySelector('[data-testid="blackjack-screen"]')!.getBoundingClientRect(); return rect.x === 0 && rect.y === 0 && Math.round(rect.width) === innerWidth && Math.round(rect.height) === innerHeight; })).toBe(true);
    await expect(host.locator('.game-playfield').getByTestId('game-controls')).toBeVisible();await expect(host.locator('.blackjack-screen > footer')).toHaveCount(0);await expect(host.getByRole('button',{name:'Pedir carta',exact:true})).toBeInViewport({ratio:1});
    await expect(host.getByRole('complementary', { name: 'Detalhes da mesa' })).toHaveCount(0);
    await host.getByRole('button', { name: 'Detalhes', exact: true }).click();
    await expect(host.getByRole('complementary', { name: 'Detalhes da mesa' })).toBeVisible();
    await host.getByRole('button', { name: 'Recolher detalhes' }).click();
    await expect(host.getByRole('complementary', { name: 'Detalhes da mesa' })).toHaveCount(0);
    await expect(host.getByTestId('own-hand')).toContainText('Seu total: 17'); await expect(guest.getByTestId('own-hand')).toContainText('Seu total: 16');
    await expect(spectator.getByTestId('own-hand')).toContainText('Você está assistindo');
    await expect(spectator.getByRole('button', { name: 'Pedir carta', exact: true })).toHaveCount(0);
    await expect(guest.getByRole('button', { name: 'Pedir carta', exact: true })).toBeDisabled();
    await host.getByRole('button', { name: 'Pedir carta', exact: true }).click();
    await expect(guest.getByTestId('turn-status')).toHaveText('Sua vez');
    await guest.getByRole('button', { name: 'Parar', exact: true }).click();
    await expect(host.getByTestId('own-hand')).toContainText('Seu total: 21');
    await host.getByRole('button', { name: 'Parar', exact: true }).click();
    await expect(host.getByTestId('turn-status')).toHaveText('Vitória'); await expect(guest.getByTestId('turn-status')).toHaveText('Derrota');
    await expect(spectator.getByTestId('turn-status')).toHaveText('Rodada concluída');
    await host.getByRole('button', { name: 'Próxima rodada', exact: true }).click();
    await expect(host.getByRole('dialog', { name: 'Nova rodada', exact: true })).toHaveCount(0);
    await expect(host.getByText(`Contra a banca · Rodada 2 · Sala ${code}`, { exact: true })).toBeVisible();
    expect(await host.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  } finally { await guestContext.close(); await spectatorContext.close(); }
});

