import {test,expect} from '@playwright/test';
import {createRuna} from './runa-helpers.js';
test('cartas são distribuídas e jogadas do assento para o descarte central',async({page:host,browser,baseURL,isMobile})=>{
  const ctx=await browser.newContext({viewport:isMobile?{width:915,height:412}:{width:1280,height:800}});const guest=await ctx.newPage();
  try {
    const code=await createRuna(host);await guest.goto(baseURL+'/?room='+code);await guest.getByRole('textbox',{name:'Seu apelido'}).fill('Bardo');await guest.getByRole('button',{name:'Entrar na sala',exact:true}).click();await host.getByRole('button',{name:'Aprovar Bardo'}).click();await host.getByRole('button',{name:'Iniciar partida',exact:true}).click();
    await expect(host.locator('[data-flight-kind="deal"]')).not.toHaveCount(0);await expect(guest.locator('[data-flight-kind="deal"]')).not.toHaveCount(0);await expect(host.locator('[data-flight-kind="deal"]')).toHaveCount(0);
    await host.getByRole('button',{name:'Jogar Coringa',exact:true}).click();await host.getByRole('button',{name:'Vermelho',exact:true}).click();await expect(guest.getByTestId('discard-turn')).toHaveText('Sua vez');
    const opponentId=await host.getByTestId('player-seat').getAttribute('data-player-id');const seat=await host.getByTestId('player-seat').boundingBox();expect(seat).not.toBeNull();
    await host.evaluate(id=>{const observer=new MutationObserver(records=>{for(const record of records)for(const node of Array.from(record.addedNodes)){if(!(node instanceof HTMLElement)||node.dataset.flightKind!=='play'||node.dataset.playerId!==id)continue;const animation=node.getAnimations()[0];if(!animation)continue;const frames=(animation.effect as KeyframeEffect).getKeyframes();const match=String(frames[0]!.transform).match(/translate\(([-\d.]+)px,\s*([-\d.]+)px\)/);const field=node.parentElement!.parentElement!.getBoundingClientRect();(window as unknown as {observedFlight:{x:number;y:number;duration:number}}).observedFlight={x:Number(match?.[1])+field.left,y:Number(match?.[2])+field.top,duration:Number(animation.effect!.getComputedTiming().duration)};observer.disconnect();}});observer.observe(document.querySelector('.rune-motion-layer')!,{childList:true});},opponentId);
    await guest.getByRole('button',{name:'Jogar 0 de Vermelho',exact:true}).click();await expect.poll(()=>host.evaluate(()=>(window as unknown as {observedFlight:unknown}).observedFlight)).toBeTruthy();
    const source=await host.evaluate(()=>(window as unknown as {observedFlight:{x:number;y:number;duration:number}}).observedFlight);
    expect(source.duration).toBeGreaterThanOrEqual(900);expect(Math.abs(source.x-(seat!.x+seat!.width/2))).toBeLessThan(3);expect(Math.abs(source.y-(seat!.y+seat!.height/2))).toBeLessThan(3);
    await expect(host.locator('.rune-pile-card')).toHaveCount(3);await expect(host.getByTestId('rune-top')).toHaveAttribute('aria-label','Descarte: 0 de Vermelho');
    expect(await host.getByTestId('rune-top').evaluate(el=>{const card=el.getBoundingClientRect();const field=el.closest('.game-playfield')!.getBoundingClientRect();return Math.abs(card.x+card.width/2-(field.x+field.width/2))<2;})).toBe(true);
    expect(await host.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  } finally {await ctx.close();}
});

test('efeitos usam áudio real, respeitam silêncio e volume persistidos; sem música',async({page})=>{
  await page.addInitScript(()=>{const original=AudioContext.prototype.createOscillator;Object.defineProperty(window,'playedEffects',{value:0,writable:true});AudioContext.prototype.createOscillator=function(){(window as unknown as {playedEffects:number}).playedEffects++;return original.call(this);};});
  await createRuna(page);await page.getByText('Personagens do anfitrião',{exact:true}).click();await page.getByRole('textbox',{name:'Personagem do anfitrião',exact:true}).fill('Ferreiro');await page.getByRole('button',{name:'Adicionar personagem'}).click();await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();
  await expect.poll(()=>page.evaluate(()=>(window as unknown as {playedEffects:number}).playedEffects)).toBeGreaterThan(0);await page.getByRole('button',{name:'Silenciar efeitos sonoros',exact:true}).click();const before=await page.evaluate(()=>(window as unknown as {playedEffects:number}).playedEffects);await page.getByRole('button',{name:'Comprar carta',exact:true}).click();expect(await page.evaluate(()=>(window as unknown as {playedEffects:number}).playedEffects)).toBe(before);
  await page.getByRole('button',{name:'Detalhes',exact:true}).click();await page.getByText('Efeitos sonoros',{exact:true}).click();const volume=page.getByRole('slider',{name:'Volume dos efeitos',exact:true});await volume.focus();await volume.press('Home');for(let i=0;i<4;i++)await volume.press('ArrowRight');await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('confrade.effects.v1')!).volume)).toBe(.2);
  expect(await page.locator('audio').count()).toBe(0);expect(await page.getByRole('button',{name:/música/i}).count()).toBe(0);await page.reload();await expect(page.getByRole('button',{name:'Ativar efeitos sonoros',exact:true})).toBeVisible();
});

test('movimento reduzido mantém cartas e ações sem voos',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});await createRuna(page);await page.getByText('Personagens do anfitrião',{exact:true}).click();await page.getByRole('textbox',{name:'Personagem do anfitrião',exact:true}).fill('Ferreiro');await page.getByRole('button',{name:'Adicionar personagem'}).click();await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();await expect(page.locator('.rune-hand-card')).toHaveCount(7);await expect(page.locator('.rune-flight')).toHaveCount(0);await page.getByRole('button',{name:'Jogar Salto de Vermelho',exact:true}).click();await expect(page.locator('.rune-pile-card')).toHaveCount(2);await expect(page.locator('.rune-flight')).toHaveCount(0);
});
