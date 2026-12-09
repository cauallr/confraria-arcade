import { expect,test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { useFixedTable } from './table-fixtures.js';
import {addRuneNpc,winRuneRound} from './runa-helpers.js';

async function create(page:Page,title:string,nickname='Aurora') {
  await useFixedTable(page);
  await page.goto('/');
  await page.getByRole('button',{name:'Jogar '+title,exact:true}).click();
  await page.getByLabel('Seu apelido').fill(nickname);
  await page.getByRole('button',{name:'Criar sala',exact:true}).click();
  return page.getByTestId('room-code').innerText();
}

test('21 mantém o espectador fora da mão atual e o coloca na próxima pelo menu compartilhado',async({page:host,browser,baseURL})=>{
  const code=await create(host,'21');
  const context=await browser.newContext();
  try{
    const guest=await context.newPage();
    await host.getByRole('button',{name:'Iniciar partida',exact:true}).click();
    await guest.goto(baseURL+'/?room='+code);
    await guest.getByLabel('Seu apelido').fill('Lia');
    await guest.getByRole('button',{name:'Entrar na sala',exact:true}).click();
    await host.getByRole('button',{name:'Detalhes',exact:true}).click();
    const details=host.getByRole('complementary',{name:'Detalhes da mesa'});
    await expect(details.getByRole('button',{name:'Voltar ao lobby'})).toBeVisible();
    await details.getByRole('button',{name:'Aprovar Lia'}).click();
    await expect(guest.getByText('Entra na próxima partida',{exact:true})).toBeVisible();
    await expect(guest.getByTestId('own-hand').locator('.playing-card')).toHaveCount(0);
    await host.getByRole('button',{name:'Recolher detalhes'}).click();
    await host.getByRole('button',{name:'Pausar partida',exact:true}).click();
    await expect(guest.getByText('Jogo pausado',{exact:true})).toBeVisible();
    await expect(host.getByRole('button',{name:'Parar',exact:true})).toBeDisabled();
    await host.getByRole('button',{name:'Continuar jogo',exact:true}).click();
    await expect(guest.getByText('Jogo pausado',{exact:true})).toHaveCount(0);
    await host.getByRole('button',{name:'Parar',exact:true}).click();
    await host.getByRole('button',{name:'Próxima rodada',exact:true}).click();
    await expect(guest.getByTestId('own-hand').locator('.playing-card')).toHaveCount(2);
    await expect(guest.getByTestId('own-hand').getByText('VOCÊ',{exact:true})).toBeVisible();
  }finally{await context.close();}
});

test('Última Runa dá cartas ao espectador autorizado na rodada seguinte',async({page:host,browser,baseURL})=>{
  const code=await create(host,'Última Runa','Mestre');
  const context=await browser.newContext();
  try{
    await addRuneNpc(host,'Guarda');
    await host.getByRole('button',{name:'Iniciar partida',exact:true}).click();
    const guest=await context.newPage();
    await guest.goto(baseURL+'/?room='+code);
    await guest.getByLabel('Seu apelido').fill('Lia');
    await guest.getByRole('button',{name:'Entrar na sala',exact:true}).click();
    await host.getByRole('button',{name:'Detalhes',exact:true}).click();
    await host.getByRole('button',{name:'Aprovar Lia',exact:true}).click();
    await host.getByRole('button',{name:'Recolher detalhes'}).click();
    await expect(guest.getByText('Entra na próxima partida',{exact:true})).toBeVisible();
    await expect(guest.locator('.rune-hand-card')).toHaveCount(0);
    await winRuneRound(host);
    await expect(guest.locator('.rune-hand-card')).toHaveCount(7,{timeout:10000});
  }finally{await context.close();}
});

test('Bingo pausa o sorteio inteiro com o mesmo aviso central e o mesmo menu',async({page})=>{
  await create(page,'Bingo');
  await page.getByRole('tab',{name:'Jogo e regras'}).click();
  await expect(page.getByRole('navigation',{name:'Seções de Jogo e regras'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Regras · Bingo',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();
  await page.getByRole('button',{name:'Pausar sorteio',exact:true}).click();
  await expect(page.getByText('Jogo pausado',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Continuar jogo',exact:true}).click();
  await expect(page.getByText('Jogo pausado',{exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Detalhes',exact:true}).click();
  await expect(page.getByRole('complementary',{name:'Detalhes da mesa'}).getByRole('button',{name:'Encerrar sala para todos'})).toBeVisible();
});
