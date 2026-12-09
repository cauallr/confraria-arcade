import {expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import {useFixedTable} from './table-fixtures.js';
export async function createRuna(page:Page){await useFixedTable(page);await page.goto('/');await expect(page.getByTestId('connection-status')).toHaveText('Conectado');await page.getByRole('button',{name:'Jogar Última Runa',exact:true}).click();await expect(page.getByRole('dialog',{name:'Criar sala de Última Runa'})).toBeVisible();await page.getByRole('textbox',{name:'Seu apelido'}).fill('Mestre');await page.getByRole('button',{name:'Criar sala',exact:true}).click();return (await page.getByTestId('room-code').innerText()).trim();}
export async function addRuneNpc(page:Page,name:string){const input=page.getByRole('textbox',{name:'Personagem do anfitrião',exact:true});if(!await input.isVisible())await page.getByText('Personagens do anfitrião',{exact:true}).click();await input.fill(name);await page.getByRole('button',{name:'Adicionar personagem',exact:true}).click();await expect(page.getByTestId('npc-row').filter({hasText:name})).toBeVisible();}
export async function passOtherTurns(page:Page){
  for(let guard=0;guard<12;guard++){
    // Turn ownership is authoritative; cosmetic camera/recap phases never gate actions.
    await expect(page.getByTestId('discard-turn')).toBeVisible();
    await expect.poll(()=>page.locator('.rune-hand-card').count()).toBeGreaterThan(0);
    const turn=await page.getByTestId('discard-turn').innerText();const banner=await page.getByTestId('controlled-hand-banner').innerText();const control=page.getByRole('combobox',{name:'Controlar mão',exact:true});const own=await control.count()?await control.locator('option:checked').innerText():'Mestre · você';if(turn==='Sua vez'&&own==='Mestre · você')return;
    const details=page.getByRole('button',{name:'Detalhes',exact:true});if(await details.count())await details.click();
    await page.getByRole('button',{name:'Forçar comprar e passar',exact:true}).click();await expect.poll(async()=>await page.getByTestId('controlled-hand-banner').innerText()!==banner||await page.getByTestId('discard-turn').innerText()!==turn).toBe(true);
    await expect.poll(()=>page.locator('.rune-hand-card').count()).toBeGreaterThan(0);await page.getByRole('button',{name:'Recolher detalhes',exact:true}).click();
  }
  throw new Error('A vez não voltou ao Mestre');
}
export const RUNE_CHAIN=['Salto de Vermelho','Salto de Azul','Salto de Verde','Salto de Roxo','Retorno de Roxo','Retorno de Vermelho','Coringa'];
export async function winRuneRound(page:Page){
  const control=page.getByRole('combobox',{name:'Controlar mão',exact:true});if(await control.count())await control.selectOption({label:'Mestre · você'});
  for(let index=0;index<RUNE_CHAIN.length;index++){
    await passOtherTurns(page);
    if(index===5){await page.getByRole('button',{name:'Última carta!',exact:true}).click();await expect(page.getByTestId('viewer-seat')).toContainText('Última carta anunciada');}
    await page.getByRole('button',{name:`Jogar ${RUNE_CHAIN[index]}`,exact:true}).click();
    if(index===6){await expect(page.getByRole('dialog',{name:'Escolha a próxima cor'})).toBeVisible();await page.getByRole('button',{name:'Vermelho',exact:true}).click();await expect(page.getByTestId('discard-turn')).toContainText('venceu a rodada');}
    else {const preview=page.getByTestId('master-hand').filter({has:page.getByRole('button',{name:'Selecionar mão de Mestre',exact:true})});await expect(await preview.count()?preview.locator('.master-preview-card'):page.locator('.rune-hand-card')).toHaveCount(6-index);}
  }
}
