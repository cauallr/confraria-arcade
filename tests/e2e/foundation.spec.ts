import { test, expect } from '@playwright/test';

test('página provisória conecta e confirma ida e volta', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('começa à mesa.');
  await expect(page.getByTestId('connection-status')).toHaveText('Conectado');
  await page.getByText('Conexão e acesso pela rede', { exact: true }).click();
  await page.getByRole('button', { name: 'Testar conexão' }).click();
  await expect(page.getByTestId('ping-result')).toHaveText(/Resposta recebida · \d+ ms/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('dois navegadores independentes conectam ao mesmo servidor', async ({ browser, baseURL }) => {
  const a = await browser.newContext();
  const b = await browser.newContext();
  try {
    const [first, second] = await Promise.all([a.newPage(), b.newPage()]);
    await Promise.all([first.goto(baseURL!), second.goto(baseURL!)]);
    for (const page of [first, second]) {
      await expect(page.getByTestId('connection-status')).toHaveText('Conectado');
      await page.getByText('Conexão e acesso pela rede', { exact: true }).click();
      await page.getByRole('button', { name: 'Testar conexão' }).click();
      await expect(page.getByTestId('ping-result')).toContainText('Resposta recebida');
    }
  } finally { await a.close(); await b.close(); }
});

test('queda e retorno da rede atualizam o status sem recarregar', async ({ page, context }) => {
  test.setTimeout(60000);
  await page.goto('/');
  await expect(page.getByTestId('connection-status')).toHaveText('Conectado');
  await page.getByText('Conexão e acesso pela rede', { exact: true }).click();
  await context.setOffline(true);
  await expect(page.getByTestId('connection-status')).not.toHaveText('Conectado', { timeout: 40000 });
  await expect(page.getByRole('button', { name: 'Testar conexão' })).toBeDisabled();
  await context.setOffline(false);
  await expect(page.getByTestId('connection-status')).toHaveText('Conectado', { timeout: 15000 });
  await page.getByRole('button', { name: 'Testar conexão' }).click();
  await expect(page.getByTestId('ping-result')).toContainText('Resposta recebida');
});


