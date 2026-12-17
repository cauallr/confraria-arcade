import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function createRoom(page: Page, game: string, name: string) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Jogar '+game, exact: true }).click();
  await page.getByRole('textbox', { name: 'Seu apelido' }).fill(name);
  await page.getByRole('button', { name: 'Criar sala', exact: true }).click();
  return page.getByTestId('room-code').innerText();
}

async function joinRoom(page: Page, url: string, name: string) {
  await page.goto(url);
  await page.getByRole('textbox', { name: 'Seu apelido' }).fill(name);
  await page.getByRole('button', { name: 'Entrar na sala', exact: true }).click();
  await expect(page.getByTestId('simple-lobby')).toBeVisible();
}

test('camarote anima a corrida e mostra somente chegadas passadas no histórico', async ({ page, browser, baseURL }) => {
  const context = await browser.newContext();
  try {
    const code = await createRoom(page, 'Aposta de cavalo', 'Apostador');
    const spectator = await context.newPage();
    await joinRoom(spectator, baseURL + '/?room=' + code, 'Torcida');
    await page.getByRole('button', { name: 'Iniciar partida' }).click();
    await expect(spectator.getByText('Você está na arquibancada')).toBeVisible();
    await expect(spectator.getByRole('region', {name:'Jogadores no camarote'})).toContainText('Apostador');
    await expect(spectator.getByRole('button', { name: 'Apostar', exact: true })).toHaveCount(0);
    const stage = page.getByRole('region', { name: 'Camarote do Hipódromo' });
    expect((await stage.boundingBox())?.height).toBeGreaterThanOrEqual(await page.evaluate(() => innerHeight));

    await page.getByRole('button', { name: 'Histórico', exact: true }).click();
    await expect(page.getByRole('complementary', { name: 'Histórico das corridas' })).toContainText('primeira corrida');
    await page.getByRole('button', { name: 'Fechar histórico' }).click();
    await page.getByRole('button', { name: 'Apostar', exact: true }).click();
    await expect(page.getByRole('radio')).toHaveCount(15);
    await expect(page.getByText(/% de chance|multiplicador/i)).toHaveCount(0);
    await page.getByRole('radio', { name: 'Secretariat' }).check();
    await expect(page.getByText('Retorno se vencer',{exact:false})).toContainText('140 PO');
    await page.getByRole('button', { name: '+25', exact: true }).click();
    await page.getByRole('button', { name: 'Confirmar aposta' }).click();
    await expect(page.locator('#vip-ticket')).toContainText('165 PO');
    await page.getByRole('radio',{name:'Tokai Teio'}).check();
    await page.getByRole('button',{name:'Confirmar aposta'}).click();
    for(const client of [page,spectator])await expect(client.locator('.vip-seats')).toContainText('130 PO');
    await page.getByRole('button', { name: 'Fechar bilhete' }).click();
    await page.getByRole('button', { name: 'Dar largada' }).click();

    const field = spectator.locator('.race-scene');
    const frame = () => field.locator('canvas').evaluate(canvas => (canvas as HTMLCanvasElement).toDataURL());
    await expect(field).toHaveAttribute('data-stage', 'racing');
    const start = await frame();
    await expect.poll(frame).not.toBe(start);
    await page.getByRole('button', { name: 'Pausar partida' }).click();
    await expect(field).toHaveAttribute('data-paused', 'true');
    await field.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const atPause = await frame();
    await expect.poll(async () => {
      await field.evaluate(() => new Promise(resolve => setTimeout(resolve, 150)));
      return frame();
    }).toBe(atPause);
    await page.getByRole('button', { name: 'Continuar jogo' }).click();
    await expect.poll(frame).not.toBe(atPause);
    await expect(spectator.getByText(/venceu a corrida!/)).toBeVisible({ timeout: 12_000 });
    await expect(page.getByText(/venceu a corrida!/)).toHaveText(await spectator.getByText(/venceu a corrida!/).innerText());
    const champion = await spectator.locator('.guild-result b').innerText();
    await expect(page.locator('.guild-result b')).toHaveText(champion);
    await expect(page.getByText(/venceu a corrida!/)).toContainText(champion);
    await spectator.getByRole('button', { name:'Dispensar resultado' }).click();
    await expect(spectator.locator('.guild-result')).toHaveCount(0);
    await expect(field.locator('[data-winner="true"]')).toHaveCount(1);
    await expect(field.locator('[data-winner="true"] .lane-place')).toHaveText('1º');
    await spectator.getByRole('button', { name: 'Histórico', exact: true }).click();
    await expect(spectator.getByRole('list', { name: 'Chegada da corrida 1' }).getByRole('listitem')).toHaveCount(15);
  } finally {
    await context.close();
  }
});

test('torcida vê os dois campos diferentes de um torneio com três jogadores', async ({ page, browser, baseURL }) => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 844, height: 390 } });
  try {
    const code = await createRoom(page, 'Queda de braço', 'Mestre');
    const guest = await context.newPage();
    await joinRoom(guest, baseURL + '/?room=' + code, 'Torcida');
    await page.getByText('Personagens do anfitrião', { exact: true }).first().click();
    for (const npc of ['Barda', 'Ferreiro']) {
      await page.getByPlaceholder('Nome do personagem').fill(npc);
      await page.getByRole('button', { name: 'Adicionar personagem' }).click();
      await expect(page.getByTestId('npc-row').filter({ hasText: npc })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Iniciar partida' }).click();
    await expect(guest.getByRole('region', { name: 'Arena de queda de braço' })).toBeVisible();
    await expect(guest.locator('.arm-scene')).toBeVisible();
    if(process.env.ARENA_CAPTURE)await guest.screenshot({path:'.cache/arm-landscape.png',fullPage:true});
    await guest.getByRole('button', { name: 'Chave do torneio' }).click();
    await expect(guest.getByRole('dialog', { name: 'Chave do torneio' })).toContainText('Avanço direto');
    await guest.keyboard.press('Escape');
    await expect(guest.locator('.arm-challenge')).toHaveCount(2);
    expect(await guest.locator('.arm-challenge').first().getAttribute('data-kind')).not.toEqual(await guest.locator('.arm-challenge').last().getAttribute('data-kind'));
    const areas = await guest.locator('.arm-duelist').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().x));
    expect(areas[0]).toBeLessThan(areas[1]!);
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(844);
    await page.getByRole('button', { name: 'Detalhes', exact: true }).click();
    await page.getByRole('button', { name: 'Encerrar partida', exact: true }).click();
    await page.getByRole('button', { name: 'Confirmar encerramento da partida' }).click();
    await expect(guest.getByText('Torneio encerrado', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Recolher detalhes' }).click();
    await expect(page.getByRole('button', { name: 'Novo torneio' })).toBeEnabled();
  } finally {
    await context.close();
  }
});
