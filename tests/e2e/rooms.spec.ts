import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

async function openHome(page: Page, url = '/') {
  await page.goto(url);
  await expect(page.getByTestId('connection-status')).toHaveText('Conectado');
}
async function createRoom(page: Page) {
  await page.getByRole('button', { name: 'Jogar 21', exact: true }).click(); await page.getByRole('textbox', { name: 'Seu apelido' }).fill('Mestre');
  await page.getByRole('button', { name: 'Criar sala', exact: true }).click();
  await expect(page.getByTestId('room-code')).toBeVisible();
  return (await page.getByTestId('room-code').innerText()).trim();
}
test('convite, espectador, aprovação e encerramento sincronizam dois navegadores', async ({ page: host, browser, baseURL, isMobile }) => {
  const context = await browser.newContext({ viewport: isMobile ? { width: 915, height: 412 } : { width: 1280, height: 800 } });
  const guest = await context.newPage();
  try {
    await openHome(host); const code = await createRoom(host);
    await openHome(guest, `${baseURL}/?room=${code}`);
    await expect(guest.getByRole('textbox', { name: 'Código da sala' })).toHaveValue(code);
    await guest.getByRole('textbox', { name: 'Seu apelido' }).fill('Bardo');
    await guest.getByRole('button', { name: 'Entrar na sala', exact: true }).click();
    await expect(host.getByTestId('member-count')).toHaveText('2 / 20 pessoas');
    const guestRow = guest.getByTestId('member-row').filter({ hasText: 'Bardo' });
    await expect(guestRow).toContainText('Espectador');
    await expect(guestRow).toContainText('Aguardando aprovação');
    await expect(guest.getByRole('button', { name: 'Aprovar Bardo' })).toHaveCount(0);
    await host.getByRole('button', { name: 'Aprovar Bardo' }).click();
    await expect(guestRow).toContainText('Jogador aprovado');
    await expect(guest.getByText('Sua participação foi aprovada. Nenhum jogo foi iniciado.')).toBeVisible();
    await host.getByRole('button', { name: 'Encerrar sala', exact: true }).click();
    await host.getByRole('button', { name: 'Confirmar encerramento', exact: true }).click();
    await expect(guest.getByText('O anfitrião encerrou a sala.')).toBeVisible();
    await expect(guest.getByRole('button', { name: 'Jogar 21', exact: true })).toBeVisible();
  } finally { await context.close(); }
});

test('entrada por código, rejeição, saída e erros de sala inexistente', async ({ page: host, browser, baseURL }) => {
  const context = await browser.newContext(); const guest = await context.newPage();
  try {
    await openHome(host); const code = await createRoom(host);
    await openHome(guest, baseURL);
    await guest.getByRole('button', { name: 'Entrar com código', exact: true }).click();await guest.getByRole('textbox', { name: 'Seu apelido' }).fill('Mago');
    await guest.getByRole('textbox', { name: 'Código da sala' }).fill('ABCDEFGH');
    await guest.getByRole('button', { name: 'Entrar na sala', exact: true }).click();
    await expect(guest.getByRole('alert')).toContainText('Sala não encontrada');
    await guest.getByRole('textbox', { name: 'Código da sala' }).fill(code);
    await guest.getByRole('button', { name: 'Entrar na sala', exact: true }).click();
    await host.getByRole('button', { name: 'Rejeitar Mago' }).click();
    await expect(guest.getByTestId('member-row').filter({ hasText: 'Mago' })).toContainText('Participação não aprovada');
    await guest.getByRole('button', { name: 'Sair da sala' }).click();
    await expect(host.getByTestId('member-count')).toHaveText('1 / 20 pessoas');
    await expect(guest.getByText('Você saiu da sala.')).toBeVisible();
  } finally { await context.close(); }
});

test('recarregar preserva identidade e uma nova aba assume sem duplicar membro', async ({ page, context }) => {
  await openHome(page); const code = await createRoom(page);
  const identityBefore = await page.evaluate(() => localStorage.getItem('confrade.session.v1'));
  await page.reload();
  await expect(page.getByTestId('room-code')).toHaveText(code);
  expect(await page.evaluate(() => localStorage.getItem('confrade.session.v1'))).toBe(identityBefore);
  const newTab = await context.newPage();
  await openHome(newTab);
  await expect(newTab.getByTestId('room-code')).toHaveText(code);
  await expect(newTab.getByTestId('member-count')).toHaveText('1 / 20 pessoas');
  await expect(page.getByText('Esta sessão está ativa em outra aba.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Jogar 21', exact: true })).toBeDisabled();
});


