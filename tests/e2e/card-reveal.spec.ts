import {test,expect} from '@playwright/test';
import {useFixedTable} from './table-fixtures.js';
for(const revealAtEnd of ['round','match'] as const)test(`duas cartas e revelação ${revealAtEnd} com resultados para jogadores e espectador`,async({page:host,browser,baseURL},testInfo)=>{
  await useFixedTable(host);
  test.setTimeout(60000);const guestContext=await browser.newContext(),watchContext=await browser.newContext();const guest=await guestContext.newPage(),watch=await watchContext.newPage();
  try{
    await host.goto('/');await expect(host.getByTestId('connection-status')).toHaveText('Conectado');await host.getByRole('button',{name:'Jogar 21',exact:true}).click();await host.getByRole('textbox',{name:'Seu apelido'}).fill('Mestre');await host.getByRole('button',{name:'Criar sala',exact:true}).click();const code=await host.getByTestId('room-code').innerText();
    for(const [page,name] of [[guest,'Bardo'],[watch,'Observador']] as const){await page.goto(`${baseURL}/?room=${code}`);await page.getByRole('textbox',{name:'Seu apelido'}).fill(name);await page.getByRole('button',{name:'Entrar na sala',exact:true}).click();}
    await host.getByRole('button',{name:'Aprovar Bardo',exact:true}).click();await host.getByRole('tab',{name:'Jogo e regras'}).click();await host.getByRole('combobox',{name:'Modalidade',exact:true}).selectOption('competitive');
    await host.getByRole('combobox',{name:'Visibilidade das cartas',exact:true}).selectOption('first-two');await host.getByRole('combobox',{name:'Revelar cartas ao final',exact:true}).selectOption(revealAtEnd);
    if(revealAtEnd==='match'){await host.getByText('Personalizar regras',{exact:true}).click();await host.getByRole('combobox',{name:'Encerrar por',exact:true}).selectOption('rounds');await host.getByRole('spinbutton',{name:'Quantidade de rodadas',exact:true}).fill('2');}
    await host.getByRole('button',{name:'Aplicar regras',exact:true}).click();await expect(host.getByRole('button',{name:'Aplicar regras',exact:true})).toBeDisabled();await host.getByRole('tab',{name:'Jogadores',exact:false}).click();await host.getByRole('button',{name:'Iniciar partida',exact:true}).click();
    const rounds=revealAtEnd==='match'?2:1;
    for(let index=0;index<rounds;index++){
      await host.getByRole('button',{name:'Pedir carta',exact:true}).click();const publicHand=watch.getByTestId('public-player-hands').filter({hasText:'Total oculto'});
      await expect(publicHand).toHaveCount(1);await expect(publicHand.locator('.playing-card[data-revealed=true]')).toHaveCount(2);await expect(publicHand.locator('.playing-card[data-revealed=false]')).toHaveCount(1);await expect(host.getByTestId('own-hand').locator('.playing-card')).toHaveCount(3);
      await guest.getByRole('button',{name:'Parar',exact:true}).click();
      if(index<rounds-1){await expect(watch.getByRole('dialog',{name:'Cartas e resultados',exact:true})).toHaveCount(0);await expect(publicHand.locator('.playing-card[data-revealed=true]')).toHaveCount(2);await host.getByRole('button',{name:'Próxima rodada',exact:true}).click();}
    }
    for(const page of [host,guest,watch]){const summary=page.getByRole('dialog',{name:'Cartas e resultados',exact:true});await expect(summary).toBeVisible();await expect(summary.getByTestId('revealed-player-result')).toHaveCount(2);await expect(summary.getByRole('article',{name:'Resultado de Mestre',exact:true})).toContainText('Derrota · 27 pontos · Estourou');await expect(summary.getByRole('article',{name:'Resultado de Bardo',exact:true})).toContainText('Vitória · 16 pontos');await expect(summary.locator('.playing-card[data-revealed=true]')).toHaveCount(5);}
    await watch.screenshot({path:testInfo.outputPath('revealed-results.png')});await watch.getByRole('button',{name:'Fechar Cartas e resultados',exact:true}).click();await expect(watch.getByTestId('own-hand').locator('.playing-card')).toHaveCount(0);await watch.getByRole('button',{name:'Cartas e resultados',exact:true}).click();await expect(watch.getByRole('dialog',{name:'Cartas e resultados',exact:true})).toBeVisible();expect(await watch.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  }finally{await guestContext.close();await watchContext.close();}
});
