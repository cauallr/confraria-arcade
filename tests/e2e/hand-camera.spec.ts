import {test,expect} from '@playwright/test';
import {createRuna,addRuneNpc} from './runa-helpers.js';

test('21 conserva a carta que estourou no resumo enquanto a próxima mão já pode jogar',async({page},info)=>{
  await page.goto('/');await page.getByRole('button',{name:'Jogar 21',exact:true}).click();await page.getByRole('textbox',{name:'Seu apelido'}).fill('Mestre');await page.getByRole('button',{name:'Criar sala',exact:true}).click();await addRuneNpc(page,'Ferreiro');await page.getByRole('tab',{name:'Jogo e regras'}).click();await page.getByRole('combobox',{name:'Preset do 21'}).selectOption('competitive');await page.getByRole('button',{name:'Aplicar regras',exact:true}).click();await page.getByRole('tab',{name:'Jogadores',exact:false}).click();await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();
  const banner=page.getByTestId('blackjack-hand-banner');await expect(banner).toContainText('Seu total: 20');const seat=await page.getByTestId('player-seat').boundingBox();
  await page.getByRole('button',{name:'Pedir carta',exact:true}).click();await expect(banner).toContainText('Você joga como Ferreiro');await expect(page.getByRole('button',{name:'Parar',exact:true})).toBeEnabled();
  const recap=page.getByTestId('hand-recap');await expect(recap).toContainText('Mestre');await expect(recap).toContainText('27 · Estourou');await expect(recap.getByRole('img')).toHaveCount(3);await expect(page.locator('.table-camera')).toHaveAttribute('data-phase','moving');
  await expect.poll(()=>page.locator('.table-surface').evaluate(el=>Math.abs(parseFloat(getComputedStyle(el).translate)||0))).toBeGreaterThan(0);await page.waitForTimeout(1100);await expect(recap).toBeVisible();await page.screenshot({path:info.outputPath('bust-recap.png')});
  const after=await page.getByTestId('player-seat').boundingBox();expect(Math.abs(seat!.x+seat!.width/2-after!.x-after!.width/2)).toBeLessThan(2);expect(Math.abs(seat!.y+seat!.height/2-after!.y-after!.height/2)).toBeLessThan(2);await expect(page.getByTestId('viewer-seat')).toContainText('Mestre');
  await page.getByRole('button',{name:'Parar',exact:true}).click();await expect(page.getByTestId('match-status')).toContainText('1 de 5');
});

test('Runa troca sem bloquear ações, respeita movimento reduzido e limpa mãos ao desconectar',async({page,context},info)=>{
  await createRuna(page);await addRuneNpc(page,'Ferreiro');await addRuneNpc(page,'Guarda');await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();
  const pile=await page.getByTestId('rune-top').boundingBox();const hand=await page.getByTestId('discard-hand').boundingBox();expect(pile!.y+pile!.height).toBeLessThanOrEqual(hand!.y);
  await page.getByRole('button',{name:'Jogar Coringa',exact:true}).click();await page.getByRole('button',{name:'Brasa',exact:true}).click();await expect(page.getByTestId('controlled-hand-banner')).toContainText('Você joga como Ferreiro');await expect(page.getByRole('button',{name:'Comprar carta',exact:true})).toBeEnabled();await expect(page.getByTestId('hand-recap')).toContainText('Mestre');await page.screenshot({path:info.outputPath('runa-recap.png')});
  await page.emulateMedia({reducedMotion:'reduce'});await page.getByRole('button',{name:'Comprar carta',exact:true}).click();const pass=page.getByRole('button',{name:'Passar',exact:true});await expect(pass).toBeEnabled();await pass.click();await expect(page.getByTestId('controlled-hand-banner')).toContainText('Você joga como Guarda');expect(await page.locator('.table-camera').evaluate(el=>getComputedStyle(el).animationName)).toBe('none');
  await context.setOffline(true);await expect(page.locator('.rune-hand-card')).toHaveCount(0);await expect(page.locator('.master-preview-card')).toHaveCount(0);await expect(page.getByTestId('hand-recap')).toHaveCount(0);await expect(page.locator('.rune-flight')).toHaveCount(0);
});
