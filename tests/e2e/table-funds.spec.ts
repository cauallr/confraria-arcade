import { expect, test } from '@playwright/test';
import { useFixedTable } from './table-fixtures.js';

test('o anfitrião repõe PO pelo menu da mesa e o 21 retoma sem voltar ao lobby',async({page:host,browser,baseURL})=>{
  const context=await browser.newContext();
  try{
    await useFixedTable(host);
    await host.goto('/');
    await host.getByRole('button',{name:'Jogar 21',exact:true}).click();
    await host.getByLabel('Seu apelido').fill('Aurora');
    await host.getByRole('button',{name:'Criar sala',exact:true}).click();
    const code=await host.getByTestId('room-code').innerText();
    const guest=await context.newPage();
    await guest.goto(baseURL+'/?room='+code);
    await guest.getByLabel('Seu apelido').fill('Lia');
    await guest.getByRole('button',{name:'Entrar na sala',exact:true}).click();
    await host.getByRole('button',{name:'Aprovar Lia',exact:true}).click();

    await host.getByRole('tab',{name:'Jogo e regras'}).click();
    await host.getByRole('combobox',{name:'Modalidade',exact:true}).selectOption('competitive');
    const gameRules=host.getByRole('button',{name:'Aplicar regras',exact:true});
    await gameRules.click();
    await expect(gameRules).toBeDisabled();
    await host.getByRole('combobox',{name:'Apostas · 21',exact:true}).selectOption('on');
    await host.getByRole('spinbutton',{name:'PO por rodada · 21',exact:true}).fill('20');
    const wagers=host.getByRole('button',{name:'Aplicar lugares e apostas',exact:true});
    await wagers.click();
    await expect(wagers).toBeDisabled();
    const guestFunds=host.getByRole('spinbutton',{name:'PO de Lia',exact:true});
    await guestFunds.fill('20');
    await guestFunds.press('Enter');

    await host.getByRole('button',{name:'Iniciar partida',exact:true}).click();
    await host.getByRole('button',{name:'Parar',exact:true}).click();
    await guest.getByRole('button',{name:'Parar',exact:true}).click();
    await expect(host.getByText('Aguardando jogadores para reiniciar')).toBeVisible();

    await guest.getByRole('button',{name:'Detalhes',exact:true}).click();
    await expect(guest.getByText('Ajustar PO',{exact:true})).toHaveCount(0);
    await guest.getByRole('button',{name:'Recolher detalhes',exact:true}).click();

    await host.getByRole('button',{name:'Detalhes',exact:true}).click();
    const details=host.getByRole('complementary',{name:'Detalhes da mesa'});
    await details.getByRole('combobox',{name:/^Jogador para ajustar PO/}).selectOption({label:'Lia'});
    await expect(details.locator('.table-funds-balance')).toContainText('0 PO');
    await details.getByLabel('Quantidade de PO',{exact:true}).fill('30');
    await details.getByRole('button',{name:'Adicionar PO',exact:true}).click();
    await expect(details.locator('.table-funds-balance')).toContainText('30 PO');
    await expect(host.getByRole('timer',{name:'Tempo até a próxima partida'})).toBeVisible();
    await expect(guest.getByText('Entre jogadores · Rodada 2 · Sala '+code,{exact:true})).toBeVisible({timeout:10000});
    await expect(host.getByTestId('simple-lobby')).toHaveCount(0);
  }finally{await context.close();}
});
