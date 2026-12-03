import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

async function create(page: Page) {
  await page.goto('/');
  await expect(page.getByTestId('connection-status')).toHaveText('Conectado');
  await page.getByRole('button', { name: 'Jogar 21', exact: true }).click(); await page.getByRole('textbox', { name: 'Seu apelido' }).fill('Mestre');
  await page.getByRole('button', { name: 'Criar sala', exact: true }).click();
  await expect(page.getByTestId('simple-lobby')).toBeVisible();
  return (await page.getByTestId('room-code').innerText()).trim();
}

test('lobby simples mostra jogadores e inicia diretamente pelo teclado', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('textbox', { name: 'Seu apelido' })).toHaveCount(0);
  const card = page.getByRole('button', { name: 'Jogar 21', exact: true });
  await expect(card).toBeEnabled();
  await card.focus(); await card.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Criar sala de 21' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Seu apelido' })).toBeFocused();
  await page.keyboard.press('Escape'); await expect(card).toBeFocused();
  await card.press('Enter'); await page.getByRole('textbox', { name: 'Seu apelido' }).fill('Mestre');
  await page.getByRole('button', { name: 'Criar sala', exact: true }).press('Enter');
  await expect(page.getByTestId('simple-lobby')).toBeVisible();
  await expect(page.getByTestId('member-row')).toHaveCount(1);
  await expect(page.getByRole('tab', { name: 'Jogadores', exact: false })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('tab', { name: 'Jogadores', exact: false }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Jogo e regras', exact: true })).toBeFocused();
  await expect(page.getByRole('tab', { name: 'Jogo e regras', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('tab', { name: 'Jogadores', exact: false })).toBeFocused();
  expect(await page.getByTestId('tavern-scene').count()).toBe(0);
  await expect(page.getByRole('button', { name: 'Iniciar partida', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Iniciar partida', exact: true }).press('Enter');
  await expect(page.getByTestId('blackjack-screen')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('jogo, vagas e convite ficam no lobby e anfitrião configura a mesa', async ({ page: host, browser, baseURL }) => {
  const context = await browser.newContext({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true });
  const guest = await context.newPage();
  try {
    const code = await create(host);
    await host.getByRole('button', { name: 'Convidar', exact: true }).click();
    expect(await host.getByRole('textbox', { name: 'Link de convite' }).inputValue()).toBe(`${baseURL}/?room=${code}`);
    await host.getByRole('button', { name: 'Fechar Convide a confraria', exact: true }).click();
    await host.getByRole('tab', { name: 'Jogo e regras', exact: true }).click();
    await host.getByRole('combobox', { name: 'Vagas nesta mesa', exact: true }).selectOption('2');
    await expect(host.getByRole('combobox', { name: 'Vagas nesta mesa', exact: true })).toHaveValue('2');
    await host.getByRole('button', { name: 'Selecionar Última Runa', exact: true }).click();
    await expect(host.getByTestId('selected-game')).toHaveText('Jogo selecionado: Última Runa');
    await host.getByRole('button', { name: 'Selecionar 21', exact: true }).click();
    await guest.goto(`${baseURL}/?room=${code}`);
    await expect(guest.getByTestId('connection-status')).toHaveText('Conectado');
    await guest.getByRole('textbox', { name: 'Seu apelido' }).fill('Bardo');
    await guest.getByRole('button', { name: 'Entrar na sala', exact: true }).tap();
    await guest.getByRole('tab', { name: 'Jogo e regras', exact: true }).tap();
    await expect(guest.getByRole('combobox', { name: 'Vagas nesta mesa', exact: true })).toHaveValue('2');
    await expect(guest.getByRole('combobox', { name: 'Vagas nesta mesa', exact: true })).toBeDisabled();
    await expect(guest.getByText('A banca compra até 16 e para ao chegar a 17 ou mais.')).toBeVisible();
    await host.getByRole('tab', { name: 'Jogadores', exact: false }).click();
    await host.getByRole('button', { name: 'Aprovar Bardo', exact: true }).click();
    await expect(host.getByRole('checkbox', { name: 'Joga nesta rodada: Bardo', exact: true })).toBeChecked();
    await host.getByRole('button', { name: 'Iniciar partida', exact: true }).click();
    await expect(guest.getByTestId('blackjack-screen')).toBeVisible();
  } finally { await context.close(); }
});

test('partida mantém vínculo ao girar e respeita movimento reduzido', async ({ page }) => {
  await create(page);
  await page.getByRole('button', { name: 'Iniciar partida', exact: true }).click();
  await expect(page.getByTestId('blackjack-screen')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.game-rotation')).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('.game-rotation')).toBeHidden();
  await expect(page.getByTestId('own-hand')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => page.locator('.own-cards .animated-card').first().evaluate((card) => getComputedStyle(card).animationName)).toBe('none');
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});


