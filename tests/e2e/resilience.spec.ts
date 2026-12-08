import {test,expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import {createRuna,addRuneNpc} from './runa-helpers.js';
async function join(page:Page,url:string,code:string){await page.goto(url+'/?room='+code);await page.getByRole('textbox',{name:'Seu apelido'}).fill('Bardo');await page.getByRole('button',{name:'Entrar na sala',exact:true}).click();}

test('transferência em partida muda controle dos personagens e troca de jogo conserva sala',async({page:host,browser,baseURL,isMobile})=>{
  const ctx=await browser.newContext({viewport:isMobile?{width:915,height:412}:{width:1280,height:800}});const guest=await ctx.newPage();
  try {
    const code=await createRuna(host);await join(guest,baseURL!,code);await host.getByRole('button',{name:'Aprovar Bardo'}).click();await addRuneNpc(host,'Ferreiro');await host.getByRole('button',{name:'Iniciar partida',exact:true}).click();
    await expect(host.getByRole('combobox',{name:'Controlar mão',exact:true})).toHaveCount(1);await expect(guest.locator('.rune-hand-card')).toHaveCount(7);
    await host.getByRole('button',{name:'Detalhes',exact:true}).click();await host.getByLabel('Administrar Bardo',{exact:true}).click();await host.getByRole('button',{name:'Nomear coanfitrião',exact:true}).click();await expect(guest.getByTestId('discard-screen')).toBeVisible();
    await host.getByLabel('Administrar Bardo',{exact:true}).click();await host.getByRole('button',{name:'Transferir anfitrião',exact:true}).click();await host.getByRole('button',{name:'Confirmar transferência',exact:true}).click();
    await expect(host.getByRole('combobox',{name:'Controlar mão',exact:true})).toHaveCount(0);await expect(host.getByTestId('master-hands')).toHaveCount(0);await expect(guest.getByTestId('master-hands')).toBeVisible();await expect(guest.getByRole('combobox',{name:'Controlar mão',exact:true})).toBeVisible();await expect(host.getByRole('button',{name:'Encerrar partida',exact:true})).toHaveCount(0);
    await guest.getByRole('button',{name:'Detalhes',exact:true}).click();await guest.getByRole('combobox',{name:'Trocar jogo e voltar ao lobby'}).selectOption('twenty-one');await expect(guest.getByRole('dialog',{name:'Trocar de jogo?',exact:true})).toBeVisible();await guest.getByRole('button',{name:'Confirmar troca de jogo',exact:true}).click();
    for(const page of [host,guest]) {await expect(page.getByTestId('room-code')).toHaveText(code);await expect(page.getByTestId('member-count')).toHaveText('2 / 20 pessoas');await expect(page.getByTestId('selected-game')).toHaveText('Jogo selecionado: 21');}
    await guest.getByRole('button',{name:'Iniciar partida',exact:true}).click();await expect(host.getByTestId('blackjack-screen')).toBeVisible();await expect(guest.getByTestId('blackjack-screen')).toBeVisible();
  } finally {await ctx.close();}
});

test('expulsar bloqueia reentrada; liberação exige novo pedido de aprovação',async({page:host,browser,baseURL})=>{
  const ctx=await browser.newContext();const guest=await ctx.newPage();
  try {
    const code=await createRuna(host);await join(guest,baseURL!,code);await host.getByRole('button',{name:'Aprovar Bardo'}).click();await host.getByLabel('Administrar Bardo',{exact:true}).click();await host.getByRole('button',{name:'Desativar Bardo',exact:true}).click();await expect(guest.getByTestId('member-row').filter({hasText:'Bardo'})).toContainText('Espectador');await host.getByRole('button',{name:'Aprovar Bardo'}).click();
    await host.getByLabel('Administrar Bardo',{exact:true}).click();await host.getByRole('button',{name:'Expulsar Bardo',exact:true}).click();await host.getByRole('button',{name:'Confirmar expulsão',exact:true}).click();await expect(guest.getByText('O anfitrião removeu você desta sala.',{exact:false})).toBeVisible();
    await join(guest,baseURL!,code);await expect(guest.getByRole('alert')).toContainText('bloqueada nesta sala');
    await host.getByText('Sessões bloqueadas (1)',{exact:true}).click();await host.getByRole('button',{name:'Liberar Bardo',exact:true}).click();await guest.getByRole('button',{name:'Entrar na sala',exact:true}).click();await expect(guest.getByTestId('member-row').filter({hasText:'Bardo'})).toContainText('Aguardando aprovação');
  } finally {await ctx.close();}
});

test('regras aplicadas persistem para nova sala; reconexão e nova aba protegem mãos',async({page:host,browser,baseURL})=>{
  const ctx=await browser.newContext();const guest=await ctx.newPage();
  try {
    const code=await createRuna(host);await host.getByRole('tab',{name:'Jogo e regras',exact:true}).click();await host.getByRole('combobox',{name:'Preset da Última Runa',exact:true}).selectOption('stacked');await host.getByRole('button',{name:'Aplicar regras da Última Runa',exact:true}).click();await expect(host.getByRole('button',{name:'Aplicar regras da Última Runa',exact:true})).toBeDisabled();
    await host.getByRole('tab',{name:/Jogadores/}).click();await join(guest,baseURL!,code);await host.getByRole('button',{name:'Aprovar Bardo'}).click();await addRuneNpc(host,'Ferreiro');await host.getByRole('button',{name:'Iniciar partida',exact:true}).click();await expect(guest.locator('.rune-hand-card')).toHaveCount(7);
    const replacement=await ctx.newPage();await replacement.goto(baseURL!);await expect(replacement.locator('.rune-hand-card')).toHaveCount(7);await expect(guest.getByText('Esta sessão está ativa em outra aba.',{exact:false})).toBeVisible();
    await replacement.reload();await expect(replacement.getByTestId('discard-hand')).toContainText('Nenhuma mão privada');await host.getByRole('button',{name:'Detalhes',exact:true}).click();await host.getByRole('button',{name:'Aprovar Bardo'}).click();await expect(replacement.getByTestId('discard-hand')).toContainText('Nenhuma mão privada');
    await host.getByRole('combobox',{name:'Trocar jogo e voltar ao lobby'}).selectOption('discard');await host.getByRole('button',{name:'Confirmar troca de jogo'}).click();await host.getByRole('button',{name:'Encerrar sala',exact:true}).click();await host.getByRole('button',{name:'Confirmar encerramento',exact:true}).click();await createRuna(host);await host.getByRole('tab',{name:'Jogo e regras',exact:true}).click();await expect(host.getByRole('combobox',{name:'Preset da Última Runa',exact:true})).toHaveValue('stacked');
  } finally {await ctx.close();}
});
