import { expect, test } from '@playwright/test';

test('o anfitrião atribui cartelas individuais e controla NPCs no salão', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Jogar Bingo', exact: true }).click();
  await page.getByRole('textbox', { name: 'Seu apelido' }).fill('Aurora');
  await page.getByRole('button', { name: 'Criar sala', exact: true }).click();
  await page.getByText('Personagens do anfitrião', { exact: true }).click();
  for (const name of ['Monge', 'Barda']) {
    await page.getByLabel('Personagem do anfitrião', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Adicionar personagem' }).click();
    await expect(page.getByTestId('npc-row').filter({ hasText: name })).toBeVisible();
  }
  await page.getByRole('tab', { name: 'Jogo e regras' }).click();
  await page.getByLabel('Cartelas de Aurora', { exact: true }).selectOption('2');
  await page.getByLabel('Cartelas de Monge', { exact: true }).selectOption('3');
  await page.getByLabel('Cartelas de Barda', { exact: true }).selectOption('1');
  await page.getByRole('button', { name: 'Iniciar partida', exact: true }).click();

  await expect(page.getByRole('list', { name: 'Jogadores no salão' }).locator('li[data-npc=true]')).toHaveCount(2);
  const controller = page.getByRole('combobox', { name: 'Controlar jogador' });
  const cards = page.locator('.bingo-card-bank');
  const tabs = cards.locator('.bingo-ticket-tabs button');
  await expect(tabs).toHaveCount(2);
  await controller.selectOption({ label: 'NPC · Monge' });
  await expect(tabs).toHaveCount(3);
  await expect(cards.getByRole('heading', { name: 'Cartelas de Monge' })).toBeAttached();
  if (testInfo.project.name === 'desktop') {
    await page.getByRole('button', { name: 'Lado a lado', exact: true }).click();
    await expect(cards.locator('.bingo-ticket:visible')).toHaveCount(2);
    await cards.getByRole('button', { name: 'Cartela 3', exact: true }).click();
    await expect(cards.locator('.bingo-ticket:visible')).toHaveCount(1);
    await page.getByRole('button', { name: 'Lado a lado', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Ver jogador Barda', exact: true }).click();
  const details = page.getByRole('dialog', { name: 'Barda', exact: true });
  await expect(details.locator('.bingo-ticket')).toHaveCount(1);
  await details.getByRole('button', { name: 'Controlar NPC', exact: true }).click();
  await expect(cards.getByRole('heading', { name: 'Cartelas de Barda' })).toBeAttached();
  await expect(tabs).toHaveCount(0);
  await expect(cards.locator('button.bingo-cell')).toHaveCount(24);
  await expect(page.getByRole('checkbox', { name: /auto/i })).toHaveCount(0);
});
