import { expect, test } from '@playwright/test';

test('configura formato, alertas, ritmo crescente e marcação só de NPCs', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Jogar Bingo', exact: true }).click();
  await page.getByRole('textbox', { name: 'Seu apelido' }).fill('Aurora');
  await page.getByRole('button', { name: 'Criar sala', exact: true }).click();
  await page.getByText('Personagens do anfitrião', { exact: true }).click();
  await page.getByLabel('Personagem do anfitrião', { exact: true }).fill('Monge');
  await page.getByRole('button', { name: 'Adicionar personagem' }).click();
  await expect(page.getByTestId('npc-row')).toContainText('Monge');
  await page.getByRole('tab', { name: 'Jogo e regras' }).click();
  await page.getByRole('combobox', { name: 'Prêmios da rodada', exact: true }).selectOption('full');
  await expect(page.getByRole('combobox', { name: 'O que vale como quina' })).toHaveCount(0);
  for (const name of ['Destacar a bola atual na cartela', 'Avisar sobre bolas anteriores por marcar']) {
    const hint = page.getByRole('checkbox', { name, exact: true });
    await hint.click();
    await expect(hint).not.toBeChecked();
  }
  const accelerate = page.getByRole('checkbox', { name: 'Ritmo crescente', exact: true });
  await accelerate.click();
  await expect(accelerate).toBeChecked();
  await expect(page.getByLabel('Automarcar para Aurora')).toHaveCount(0);
  const autoMark = page.getByRole('checkbox', { name: 'Automarcar para Monge' });
  await autoMark.click();
  await expect(autoMark).toBeChecked();
  await page.getByRole('button', { name: 'Iniciar partida', exact: true }).click();

  await expect(page.locator('.bingo-round-label')).toContainText('Cartela cheia');
  await expect(page.locator('button.bingo-cell')).toHaveCount(24);
  await expect(page.locator('[data-hint]')).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Controlar jogador' }).selectOption({ label: 'NPC · Monge' });
  await expect(page.getByText('NPC com marcação automática.')).toBeVisible();
  await expect(page.locator('.bingo-card-bank .bingo-ticket[data-playable=false]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pedir Bingo!', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Prêmios', exact: true }).click();
  const prizes = page.getByRole('dialog', { name: 'Prêmios da rodada' });
  await expect(prizes.getByRole('heading', { name: 'Cartela cheia' })).toBeVisible();
  await expect(prizes.getByRole('heading', { name: 'Quina' })).toHaveCount(0);
});
