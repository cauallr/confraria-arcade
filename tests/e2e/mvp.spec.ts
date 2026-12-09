import {test,expect} from '@playwright/test';
import {createRuna,addRuneNpc} from './runa-helpers.js';

test('mestre vê suas mãos e troca automaticamente sem deslocar assentos; humanos continuam privados',async({page:host,browser,baseURL,isMobile})=>{
  const ctx=await browser.newContext({viewport:isMobile?{width:915,height:412}:{width:1280,height:800}});const guest=await ctx.newPage();
  try {
    const code=await createRuna(host);await guest.goto(baseURL+'/?room='+code);await guest.getByRole('textbox',{name:'Seu apelido'}).fill('Bardo');await guest.getByRole('button',{name:'Entrar na sala',exact:true}).click();await host.getByRole('button',{name:'Aprovar Bardo'}).click();await addRuneNpc(host,'Ferreiro');await addRuneNpc(host,'Guarda');await host.getByRole('button',{name:'Iniciar partida',exact:true}).click();
    await expect(host.getByTestId('master-hands')).toBeVisible();await expect(host.getByTestId('master-hand')).toHaveCount(3);await expect(host.locator('.master-preview-card')).toHaveCount(21);await expect(host.getByTestId('master-hands').getByRole('group',{name:'Cartas de Bardo',exact:true})).toHaveCount(0);await expect(guest.getByTestId('master-hands')).toHaveCount(0);await expect(guest.locator('.master-preview-card')).toHaveCount(0);
    await host.getByRole('button',{name:'Jogar Coringa',exact:true}).click();await host.getByRole('button',{name:'Vermelho',exact:true}).click();await expect(guest.getByTestId('discard-turn')).toHaveText('Sua vez');await host.getByRole('button',{name:'Selecionar mão de Guarda',exact:true}).click();await expect(host.getByTestId('controlled-hand-banner')).toContainText('Consultando a mão de Guarda');await expect(host.getByRole('button',{name:'Comprar carta',exact:true})).toHaveCount(0);
    await host.getByRole('button',{name:'Detalhes',exact:true}).click();await host.getByRole('button',{name:'Forçar comprar e passar',exact:true}).click();await host.getByRole('button',{name:'Recolher detalhes',exact:true}).click();await expect(host.getByTestId('controlled-hand-banner')).toContainText('Você joga como Ferreiro');await expect(host.getByRole('combobox',{name:'Controlar mão',exact:true})).toHaveValue(await host.getByRole('option',{name:'Ferreiro · personagem',exact:true}).getAttribute('value') as string);
    const npcId=await host.getByRole('option',{name:'Ferreiro · personagem',exact:true}).getAttribute('value');const seat=host.locator('[data-testid="player-seat"][data-player-id="'+npcId+'"]');const before=await seat.boundingBox();await expect(seat).toHaveClass(/active-turn/);await expect(host.getByTestId('viewer-seat')).not.toHaveClass(/active-turn/);await expect(host.getByTestId('viewer-seat')).toContainText('Mestre');await expect(host.getByTestId('viewer-seat')).not.toContainText('VOCÊ');
    await host.locator('.rune-hand-card.legal-card:enabled').first().click();await expect(host.getByTestId('controlled-hand-banner')).toContainText('Você joga como Guarda');const after=await seat.boundingBox();expect(Math.abs(before!.x+before!.width/2-after!.x-after!.width/2)).toBeLessThan(2);expect(Math.abs(before!.y+before!.height/2-after!.y-after!.height/2)).toBeLessThan(2);await expect(host.getByTestId('viewer-seat')).toContainText('Mestre');
    await expect(host.getByTestId('master-hand').filter({has:host.getByRole('button',{name:'Selecionar mão de Ferreiro',exact:true})}).locator('.master-preview-card')).toHaveCount(6);expect(await host.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  }finally{await ctx.close();}
});

test('marca revisada e entrada por código aparecem antes da apresentação e catálogo',async({page})=>{
  await page.goto('/');await expect(page).toHaveTitle(/CONFRARIA ARCADE/);await expect(page.getByRole('link',{name:'CONFRARIA ARCADE, início',exact:true})).toBeVisible();const join=page.getByRole('button',{name:'Entrar com código',exact:true});await expect(join).toBeInViewport({ratio:1});const box=await join.boundingBox();const hero=await page.locator('.intro').boundingBox();expect(box!.y).toBeLessThan(hero!.y);await join.click();await expect(page.getByRole('dialog',{name:'Entrar na sala',exact:true})).toBeVisible();await expect(page.getByRole('textbox',{name:'Seu apelido'})).toBeFocused();
});

test('avisos de queda e retorno são visíveis na mesa e não restauram mão abandonada',async({page,context})=>{
  await createRuna(page);await addRuneNpc(page,'Ferreiro');await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();await expect(page.getByTestId('master-hands')).toBeVisible();await context.setOffline(true);await expect(page.getByTestId('connection-notice')).toContainText(/Conexão perdida|Reconectando/);await expect(page.getByRole('button',{name:'Comprar carta',exact:true})).toHaveCount(0);await context.setOffline(false);await expect(page.getByTestId('connection-notice')).toContainText('Conexão restabelecida',{timeout:12_000});await expect(page.getByTestId('master-hand').filter({has:page.getByRole('button',{name:'Selecionar mão de Mestre',exact:true})})).toHaveCount(0);
});

test('mãos do mestre continuam usáveis em celular menor e com movimento reduzido',async({page})=>{
  await page.setViewportSize({width:667,height:375});await page.emulateMedia({reducedMotion:'reduce'});await createRuna(page);await addRuneNpc(page,'Ferreiro');await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();await expect(page.getByTestId('controlled-hand-banner')).toContainText('Você joga como Mestre');await expect(page.getByTestId('master-hands')).toBeVisible();await expect(page.getByRole('button',{name:'Comprar carta',exact:true})).toBeInViewport({ratio:1});await expect(page.getByRole('button',{name:'Detalhes',exact:true})).toBeInViewport({ratio:1});await expect(page.locator('.rune-flight')).toHaveCount(0);expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);await page.getByRole('button',{name:'Recolher mãos do mestre',exact:true}).click();await expect(page.getByTestId('master-hands')).toHaveCount(0);await page.getByRole('button',{name:'Mãos do mestre',exact:true}).click();await expect(page.getByTestId('master-hands')).toBeVisible();
});

test('Runa com dez participantes mantém dez mãos privadas e ações acessíveis',async({page})=>{
  await page.setViewportSize({width:915,height:412});await createRuna(page);
  for(let i=1;i<=9;i++)await addRuneNpc(page,'Personagem '+i);
  await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();
  await expect(page.getByTestId('master-hand')).toHaveCount(10);await expect(page.locator('.master-preview-card')).toHaveCount(70);await expect(page.getByTestId('player-seat')).toHaveCount(9);
  await expect(page.locator('.game-playfield').getByTestId('game-controls')).toBeVisible();await expect(page.locator('.blackjack-screen > footer')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Comprar carta',exact:true})).toBeInViewport({ratio:1});
  await page.getByRole('button',{name:'Selecionar mão de Personagem 9',exact:true}).click();await expect(page.getByTestId('controlled-hand-banner')).toContainText('Personagem 9');
  await page.getByRole('button',{name:'Voltar à mão da vez',exact:true}).click();await expect(page.getByTestId('controlled-hand-banner')).toContainText('Você joga como Mestre');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
