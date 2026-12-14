import { test, expect } from '@playwright/test';

test('salão 2.5D mostra jogadores, cartelas configuráveis e espectadores', async ({ page, browser, baseURL }, testInfo) => {
  const guestContext = await browser.newContext();
  const spectatorContext = await browser.newContext();
  try {
    await page.goto('/');
    await page.getByRole('button', { name: 'Jogar Bingo', exact: true }).click();
    await page.getByRole('textbox', { name: 'Seu apelido' }).fill('Mestre do salão');
    await page.getByRole('button', { name: 'Criar sala', exact: true }).click();
    const code = await page.getByTestId('room-code').innerText();
    const guest = await guestContext.newPage();
    const spectator = await spectatorContext.newPage();
    for (const [client, nickname] of [[guest, 'Barda'], [spectator, 'Torcida']] as const) {
      await client.goto(baseURL + '/?room=' + code);
      await client.getByRole('textbox', { name: 'Seu apelido' }).fill(nickname);
      await client.getByRole('button', { name: 'Entrar na sala', exact: true }).click();
      await expect(client.getByTestId('room-code')).toHaveText(code);
    }
    await page.getByRole('button', { name: 'Aprovar Barda', exact: true }).click();
    await page.getByRole('tab', { name: 'Jogo e regras' }).click();
    await page.getByRole('combobox',{name:/^Cartelas de Barda/}).selectOption('2');
    await expect(page.getByRole('combobox',{name:/^Cartelas de Barda/})).toHaveValue('2');
    await page.getByRole('combobox',{name:/^Visibilidade das cartelas/}).selectOption('public');
    await expect(page.getByRole('combobox',{name:/^Visibilidade das cartelas/})).toHaveValue('public');
    await page.getByRole('button', { name: 'Iniciar partida', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Salão de Bingo', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Pedir Bingo!', exact: true })).toBeDisabled();
    await expect(spectator.getByRole('heading', { name: 'Você está na torcida' })).toBeVisible();
    await expect(spectator.getByRole('heading', { name: 'Suas cartelas' })).toHaveCount(0);
    await expect(guest.getByRole('heading', { name: 'Suas cartelas' })).toBeVisible();
    await expect(guest.getByRole('checkbox', { name: /auto/i })).toHaveCount(0);
    await expect(guest.getByRole('list', { name: 'Jogadores no salão' })).toContainText('Mestre do salão');
    await expect(guest.getByRole('list', { name: 'Espectadores no salão' })).toContainText('Torcida');

    await spectator.getByRole('button', { name: 'Ver cartelas de Barda', exact: true }).click();
    const openCards = spectator.getByRole('dialog', { name: 'Barda', exact: true });
    await expect(openCards.locator('.bingo-ticket')).toHaveCount(2);
    await expect(openCards.locator('button.bingo-cell')).toHaveCount(0);
    await openCards.getByRole('button', { name: 'Fechar Barda' }).click();

    const guestCells = guest.getByRole('region', { name: 'Suas cartelas' }).locator('.bingo-cell');
    const firstTicket = await guestCells.allTextContents();
    expect(firstTicket).toHaveLength(25);
    await guest.getByRole('button', { name: 'Cartela 2', exact: true }).click();
    expect(await guestCells.allTextContents()).not.toEqual(firstTicket);

    await expect(page.locator('.bingo-called')).toHaveText(/Saiu [BINGO]–\d+/);
    const called = await page.locator('.bingo-called').innerText();
    await page.getByRole('button', { name: 'Pausar sorteio' }).click();
    await expect(guest.getByText('Sorteio pausado pelo anfitrião')).toBeVisible();
    await expect(guest.locator('.bingo-called')).toHaveText(called);
    await expect(spectator.locator('.bingo-called')).toHaveText(called);
    await page.getByRole('button', {name:'Painel de bolas'}).click();
    await page.locator('.draw-log summary').click();
    await expect(page.locator('.draw-log li').first()).toHaveText(called.replace('Saiu ', ''));
    await page.keyboard.press('Escape');
    await expect(page.locator('button.bingo-cell[aria-pressed=true]')).toHaveCount(0);
    await guest.reload();
    await expect(guest.getByRole('button', { name: 'Cartela 1', exact: true })).toHaveAttribute('aria-pressed', 'true');
    expect(await guestCells.allTextContents()).toEqual(firstTicket);

    if (testInfo.project.name === 'desktop') {
      await page.getByRole('button', { name: 'Tela cheia', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Sair da tela cheia' })).toHaveAttribute('aria-pressed', 'true');
      await page.getByRole('button', { name: 'Sair da tela cheia' }).click();
    }
    await page.getByRole('button', { name: 'Silenciar efeitos sonoros' }).click();
    await expect(page.getByRole('button', { name: 'Ativar efeitos sonoros' })).toBeVisible();

    await page.getByRole('button', { name: 'Detalhes', exact: true }).click();
    await page.getByRole('button', { name: 'Encerrar partida', exact: true }).click();
    await page.getByRole('button', { name: 'Confirmar encerramento da partida' }).click();
    await expect(guest.getByRole('heading', { name: 'Fim da rodada' })).toBeVisible();
    await page.getByRole('button', { name: 'Voltar ao lobby', exact: true }).click();
    await expect(page.getByTestId('selected-game')).toHaveText('Jogo selecionado: Bingo');
    await page.getByRole('tab', { name: 'Jogo e regras' }).click();
    await page.getByRole('combobox',{name:/^Visibilidade das cartelas/}).selectOption('private');
    await expect(page.getByRole('combobox',{name:/^Visibilidade das cartelas/})).toHaveValue('private');
    await page.getByRole('button', { name: 'Iniciar partida', exact: true }).click();
    await spectator.getByRole('button', { name: 'Ver jogador Barda' }).click();
    const privatePlayer = spectator.getByRole('dialog', { name: 'Barda', exact: true });
    await expect(privatePlayer).toContainText('As cartelas desta rodada são privadas.');
    await expect(privatePlayer.locator('.bingo-ticket')).toHaveCount(0);
  } finally {
    await guestContext.close();
    await spectatorContext.close();
  }
});
