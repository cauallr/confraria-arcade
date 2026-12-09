import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function create(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Jogar Poker', exact: true }).click();
  await page.getByRole('textbox', { name: 'Seu apelido' }).fill('Aurora');
  await page.getByRole('button', { name: 'Criar sala', exact: true }).click();
  const code=await page.getByTestId('room-code').innerText();
  await page.getByRole('tab',{name:'Jogo e regras'}).click();
  await page.getByRole('combobox',{name:/^Ordem dos assentos/}).selectOption('manual');
  await page.getByRole('button',{name:'Aplicar lugares e apostas'}).click();
  await page.getByRole('tab',{name:'Jogadores'}).click();
  return code;
}

async function fund(page: Page, nickname: string, amount = '200') {
  const stack = page.getByRole('spinbutton', {name:'PO de ' + nickname, exact:true});
  await stack.fill(amount);
  await stack.press('Enter');
}

test('paga o Casino Hold’em com PO, recebe turn e river e encerra no limite', async ({ page }) => {
  await create(page);
  await page.getByRole('tab', {name:'Jogo e regras'}).click();
  await page.getByRole('combobox', {name:'Modalidade do Poker'}).selectOption('house');
  await page.getByRole('spinbutton',{name:'Limite de mãos',exact:true}).fill('1');
  await page.getByRole('button', {name:'Aplicar regras do Poker'}).click();
  await expect(page.getByRole('button',{name:'Aplicar regras do Poker'})).toBeDisabled();
  await expect(page.getByRole('spinbutton',{name:'PO de Aurora',exact:true})).toHaveValue('200');
  await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();
  await expect(page.getByRole('img',{name:'Dante, crupiê em estilo anime'})).toBeVisible();
  await expect(page.locator('.poker-board-slot')).toHaveCount(5);
  await expect(page.locator('.poker-board .poker-card')).toHaveCount(3);
  await page.getByRole('button',{name:'Pagar 20 PO',exact:true}).click();
  await expect(page.locator('.poker-board .poker-card')).toHaveCount(5);
  await page.getByRole('button',{name:'Detalhes',exact:true}).click();
  await expect(page.getByRole('button',{name:'Voltar ao lobby',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Recolher detalhes',exact:true}).click();
  await expect(page.getByRole('timer',{name:'Tempo até a próxima partida'})).toBeVisible();
  await page.getByRole('button',{name:'Pausar espera',exact:true}).click();
  await expect(page.getByRole('timer',{name:'Tempo até a próxima partida'})).toContainText('Espera pausada');
});

test('aposta, paga e passa em ordem de assento entre dois navegadores', async ({ page, browser, baseURL }) => {
  const context = await browser.newContext();
  try {
    const code = await create(page);
    const guest = await context.newPage();
    await guest.goto(baseURL + '/?room=' + code);
    await guest.getByRole('textbox',{name:'Seu apelido'}).fill('Lia');
    await guest.getByRole('button',{name:'Entrar na sala',exact:true}).click();
    await page.getByRole('button',{name:'Aprovar Lia',exact:true}).click();
    await page.getByRole('tab',{name:'Jogo e regras'}).click();
    await fund(page,'Aurora');
    await fund(page,'Lia','120');
    await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();
    await page.getByRole('button',{name:'Aumentar',exact:true}).click();
    await expect(page.getByRole('spinbutton',{name:/Total nesta etapa/})).toHaveValue('20');
    await page.getByRole('button',{name:'Aumentar para 20 PO',exact:true}).click();
    await expect(guest.locator('.poker-bet-callout')).toContainText('Aposta aumentada');
    await expect(guest.getByRole('group',{name:'Ações de Poker'})).toBeVisible();
    await expect(guest.locator('.poker-seat[data-viewer="true"]')).toContainText('110 PO');
    await expect(guest.locator('.poker-board .poker-card')).toHaveCount(0);
    await expect(guest.getByRole('img',{name:'Carta oculta'})).toHaveCount(2);
    await guest.getByRole('button',{name:'Pagar 10 PO',exact:true}).click();
    await expect(page.locator('.poker-board .poker-card')).toHaveCount(3);
    await guest.getByRole('button',{name:'Passar',exact:true}).click();
    await expect(page.locator('.poker-action-cue[data-action=check]')).toContainText('Passou');
    await expect(page.locator('.poker-double-tap i')).toHaveCount(2);
    await page.getByRole('button',{name:'Apostar',exact:true}).click();
    await page.getByRole('button',{name:'Adicionar 5 PO',exact:true}).click();
    await page.getByRole('button',{name:'Apostar 15 PO',exact:true}).click();
    await guest.getByRole('button',{name:'Fold',exact:true}).click();
    await expect(page.locator('.poker-action-cue[data-action=fold]')).toContainText('Fold');
    await expect(page.getByRole('timer',{name:'Tempo até a próxima partida'})).toBeVisible();
    await expect(page.locator('.poker-dock-status')).toContainText('Pote para Aurora');
  } finally { await context.close(); }
});
