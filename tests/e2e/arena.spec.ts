import {test,expect} from '@playwright/test';

for(const game of ['Truco','Gaudério','Sinuca','Aposta de cavalo']){
 test('Arena multiplayer · '+game,async({page,browser,baseURL})=>{
  test.setTimeout(50000);
  const context=await browser.newContext();
  try{
   const guest=await context.newPage();
   await page.goto('/');
   await page.getByRole('button',{name:'Jogar '+(game==='Gaudério'?'Truco':game),exact:true}).click();
   await page.getByRole('textbox',{name:'Seu apelido'}).fill('Dora');
   await page.getByRole('button',{name:'Criar sala',exact:true}).click();
   const code=await page.getByTestId('room-code').innerText();
   await guest.goto(baseURL+'/?room='+code);
   await guest.getByRole('textbox',{name:'Seu apelido'}).fill('Bento');
   await guest.getByRole('button',{name:'Entrar na sala',exact:true}).click();
   await page.getByRole('button',{name:'Aprovar Bento',exact:true}).click();
   if(game==='Sinuca'){
    await expect(page.locator('.pool-lineup-table')).toHaveCount(3);
    await page.getByRole('tab',{name:'Jogo e regras'}).click();
    await page.getByLabel('Modalidade da Sinuca').selectOption('0');
   }
   if(game==='Gaudério'){
    await page.getByRole('tab',{name:'Jogo e regras'}).click();
    await page.getByLabel('Variante de Truco').selectOption('gauderio');
    await page.getByLabel('Apostas · Truco').selectOption('on');
    await page.getByRole('button',{name:'Aplicar lugares e apostas'}).click();
   }
   if(game==='Aposta de cavalo'){
    await page.getByRole('tab',{name:'Jogo e regras'}).click();
    await page.getByLabel('Modalidade do hipódromo').selectOption('ride');
   }
   await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();
   await expect(guest.locator('.arena-hall')).toBeVisible();
   await expect(page.locator('.arena-hall')).toBeVisible();
   if(game==='Gaudério')for(const client of [page,guest]){
    await expect(client.locator('.arena-hall h1')).toHaveText('Truco Gaudério');
    await expect(client.locator('.arena-po')).toHaveText(['190 PO','190 PO']);
   }
   await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2)).toBe(true);
   if(process.env.ARENA_CAPTURE)await page.screenshot({path:'.cache/'+game+'-'+page.viewportSize()?.width+'.png',fullPage:true,animations:'disabled',scale:'css'});
   const [first,second]=(await page.locator('.arena-note').innerText()).includes('Sua vez')?[page,guest]:[guest,page];
   if(game==='Truco'||game==='Gaudério'){
    await expect(guest.locator('button.deck-card')).toHaveCount(3);
    await expect(page.locator('button.deck-card')).toHaveCount(3);
    await first.getByText('Truco!',{exact:true}).click();
    await second.getByText(game==='Gaudério'?'Pedir 3':'Pedir 6').click();
    await first.getByText(game==='Gaudério'?'Aceitar 3':'Aceitar 6').click();
    await first.locator('button.deck-card').first().click();
    await second.reload();
    await expect(second.locator('.tricks .deck-card')).toHaveCount(1);
    await second.locator('button.deck-card').first().click();
    await expect(first.locator('.tricks .deck-card')).toHaveCount(2);
   }else if(game==='Sinuca'){
    await first.getByText('Tacada',{exact:true}).click();
    await expect(guest.locator('.arena-note')).toContainText('Tacada em curso');
    await expect(page.locator('.arena-note')).not.toContainText('Tacada em curso',{timeout:8000});
    await expect(guest.locator('.arena-note')).not.toContainText('Tacada em curso');
    await expect(first.locator('.arena-seats')).toContainText('Bento');
    await expect(second.locator('.arena-seats')).toContainText('Dora');
    await page.getByRole('button',{name:'Detalhes',exact:true}).click();
    await page.getByRole('button',{name:'Encerrar partida',exact:true}).click();
    await page.getByRole('button',{name:'Confirmar encerramento da partida'}).click();
    await expect(guest.locator('.arena-note')).toHaveText('Partida encerrada');
   }else{
    const button=page.getByRole('button',{name:/Galopar/});
    await button.click();
    await expect(button).toContainText('1');
    // The race accepts at most ten strides per second.
    await page.waitForTimeout(160);
    await page.keyboard.press('Space');
    await expect(button).toContainText('2');
    await expect(guest.locator('.guild-result b')).toHaveText('Dora',{timeout:20000});
    await expect(page.locator('.guild-result b')).toHaveText('Dora');
    await page.getByLabel('Dispensar resultado').click();
    await page.getByText('Revanche',{exact:true}).click();
    await expect(button).toContainText('0');
   }
  }finally{await context.close();}
 });
}
