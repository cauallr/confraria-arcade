import { test, expect } from '@playwright/test';

test('lobby carrega o favicon e oculta os diagnósticos', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('começa à mesa.');
  await expect(page.getByTestId('connection-status')).toHaveText('Conectado');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.getByRole('button',{name:'Testar conexão'})).toHaveCount(0);
  await expect(page.getByTestId('connection-status')).toBeHidden();
  const icon=await page.locator('link[rel=icon]').getAttribute('href');
  const response=await page.request.get(icon!);
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('image/svg+xml');
  expect(await page.evaluate(async()=>{const img=new Image();img.src=document.querySelector<HTMLLinkElement>('link[rel=icon]')!.href;await img.decode();return img.naturalWidth===img.naturalHeight;})).toBe(true);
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
    }
  } finally { await a.close(); await b.close(); }
});

test('queda e retorno da rede atualizam o status sem recarregar', async ({ page, context }) => {
  test.setTimeout(60000);
  await page.goto('/');
  await expect(page.getByTestId('connection-status')).toHaveText('Conectado');
  await context.setOffline(true);
  await expect(page.getByTestId('connection-status')).not.toHaveText('Conectado', { timeout: 40000 });
  await context.setOffline(false);
  await expect(page.getByTestId('connection-status')).toHaveText('Conectado', { timeout: 15000 });
});



test('21 inicia entre jogadores com uma única ação disponível por vez',async({page,browser,baseURL})=>{
 const guest=await browser.newPage({viewport:{width:844,height:390},hasTouch:true});
 try{
  await page.goto('/');
  await page.getByRole('button',{name:'Jogar 21',exact:true}).click();
  await page.getByRole('textbox',{name:'Seu apelido'}).fill('Aurora');
  await page.getByRole('button',{name:'Criar sala',exact:true}).click();
  await guest.goto(baseURL+'/?room='+await page.getByTestId('room-code').innerText());
  await guest.getByRole('textbox',{name:'Seu apelido'}).fill('Bento');
  await guest.getByRole('button',{name:'Entrar na sala',exact:true}).click();
  await page.getByRole('button',{name:'Aprovar Bento',exact:true}).click();
  await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();
  await expect(page.locator('.game-brand')).toContainText('Entre jogadores');
  const stop=(client:typeof page)=>client.getByRole('button',{name:'Parar',exact:true});
  await expect.poll(async()=>Number(await stop(page).isEnabled())+Number(await stop(guest).isEnabled()),{timeout:3000}).toBe(1);
  const [first,next]=await stop(page).isEnabled()?[page,guest]:[guest,page];
  await stop(first).click();await expect(stop(next)).toBeEnabled();
  await guest.setViewportSize({width:390,height:844});
  await expect(guest.locator('.rotate-game')).toBeVisible();
 }finally{await guest.close();}
});
