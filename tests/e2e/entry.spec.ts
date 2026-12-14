import {test,expect} from '@playwright/test';
test('catálogo sem apelido e cinco anúncios sem abrir salas indisponíveis',async({page})=>{
  await page.goto('/');await expect(page.getByTestId('connection-status')).toHaveText('Conectado');await expect(page.getByRole('textbox',{name:'Seu apelido'})).toHaveCount(0);await expect(page.getByTestId('coming-soon-game')).toHaveCount(5);
  for(const title of ['Ludo','Quebra-cabeça','Gartic','Tiro ao alvo','Arco e flecha']) {const card=page.getByTestId('coming-soon-game').filter({has:page.getByRole('heading',{name:title,exact:true})});await expect(card).toContainText('Em breve');await expect(card.getByRole('button')).toBeDisabled();}
  for (const title of ['Truco','Sinuca','Bingo', 'Aposta de cavalo', 'Queda de braço']) {
    await expect(page.getByRole('button',{name:'Jogar '+title,exact:true})).toBeEnabled();
  }
  await expect(page.getByText('Inspirado em UNO.',{exact:false})).toBeVisible();await page.getByRole('button',{name:'Jogar 21',exact:true}).click();await expect(page.getByRole('dialog',{name:'Criar sala de 21'})).toBeVisible();await expect(page.getByRole('button',{name:'Criar sala',exact:true})).toBeInViewport({ratio:1});await page.getByRole('textbox',{name:'Seu apelido'}).fill('Confrade');await page.getByRole('button',{name:'Criar sala',exact:true}).click();await expect(page.getByTestId('selected-game')).toHaveText('Jogo selecionado: 21');
});
test('convite exige confirmar apelido mesmo com nome salvo no navegador',async({page:host,browser,baseURL})=>{
  const context=await browser.newContext({viewport:{width:915,height:412},hasTouch:true});await context.addInitScript(()=>localStorage.setItem('confrade.nickname.v1','Nome antigo'));const guest=await context.newPage();
  try {await host.goto('/');await host.getByRole('button',{name:'Jogar 21',exact:true}).click();await host.getByRole('textbox',{name:'Seu apelido'}).fill('Mestre');await host.getByRole('button',{name:'Criar sala',exact:true}).click();const code=await host.getByTestId('room-code').innerText();await guest.goto(`${baseURL}/?room=${code}`);await expect(guest.getByRole('dialog',{name:'Entrar na sala',exact:true})).toBeVisible();await expect(guest.getByRole('button',{name:'Entrar na sala',exact:true})).toBeInViewport({ratio:1});await expect(guest.getByRole('textbox',{name:'Seu apelido'})).toHaveValue('Nome antigo');await expect(host.getByTestId('member-count')).toHaveText('1 / 20 pessoas');await expect(guest.getByTestId('simple-lobby')).toHaveCount(0);await guest.getByRole('textbox',{name:'Seu apelido'}).fill('Visitante');await guest.getByRole('button',{name:'Entrar na sala',exact:true}).click();await expect(host.getByTestId('member-count')).toHaveText('2 / 20 pessoas');await expect(guest.getByRole('dialog')).toHaveCount(0);}finally{await context.close();}
});


