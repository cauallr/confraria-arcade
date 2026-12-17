import {expect,test} from '@playwright/test';
import type {Page} from '@playwright/test';

async function create(page:Page, game:string) {
  await page.goto('/');
  await page.getByRole('button',{name:'Jogar '+game,exact:true}).click();
  await page.getByRole('textbox',{name:'Seu apelido'}).fill('Aurora');
  await page.getByRole('button',{name:'Criar sala',exact:true}).click();
  return page.getByTestId('room-code').innerText();
}

test('perfil, chat, tomate e combinação privada na mesa de Poker',async({page,browser,baseURL})=>{
  const context=await browser.newContext();
  try{
    const code=await create(page,'Poker');
    const guest=await context.newPage();
    await guest.goto(baseURL+'/?room='+code);
    await guest.getByRole('textbox',{name:'Seu apelido'}).fill('Lia');
    await guest.getByText('Personagem na mesa (opcional)').click();
    await guest.getByRole('textbox',{name:'Nome completo do personagem'}).fill('Lia dos Pinheiros');
    await guest.getByLabel('Imagem do personagem',{exact:true}).setInputFiles({
      name:'portrait.png',mimeType:'image/png',
      buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jEfkAAAAASUVORK5CYII=','base64'),
    });
    await expect(guest.getByRole('checkbox',{name:'Mostrar minha imagem na mesa'})).toBeChecked();
    await guest.getByRole('button',{name:'Entrar na sala',exact:true}).click();
    await page.getByRole('button',{name:'Aprovar Lia',exact:true}).click();
    await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();
    await expect(page.getByRole('button',{name:'Perfil de Lia'}).locator('img')).toBeVisible();
    await page.getByRole('button',{name:'Perfil de Lia'}).click();
    const profile=page.getByRole('dialog',{name:'Perfil de Lia'});
    await expect(profile).toContainText('Lia dos Pinheiros');
    await profile.getByRole('button',{name:/Jogar tomate/}).click();
    await expect(guest.locator('.table-impact[data-emote=tomato]')).toBeAttached();
    await page.getByRole('button',{name:'Perfil de Lia'}).click();
    await profile.getByRole('button',{name:/Aplausos/}).click();
    await expect(guest.locator('.table-impact[data-emote=clap]')).toBeAttached();
    await guest.getByRole('button',{name:'Chat e reações',exact:true}).click();
    await guest.getByRole('textbox',{name:'Mensagem para a mesa'}).fill('Boa rodada!');
    await guest.getByRole('button',{name:'Enviar',exact:true}).click();
    await expect(page.locator('.table-bubble')).toContainText('Boa rodada!');
    await expect(page.locator('.poker-private-combination')).toBeVisible();
    await expect(page.locator('.poker-own-cards [data-highlighted=true]')).not.toHaveCount(0);
    await expect(page.locator('.poker-seat-cards [data-highlighted=true]')).toHaveCount(0);
    await page.getByRole('button',{name:'Combinações',exact:true}).click();
    await expect(page.getByRole('complementary',{name:'Combinações de Poker'}).getByText('Uma trinca mais um par.')).toBeVisible();
  }finally{await context.close();}
});

for(const game of ['21','Última Runa','Bingo','Poker']) {
  test(game+' envia frases e emotes pelo próprio personagem',async({page:host,browser,baseURL})=>{
    const context=await browser.newContext();
    try{
      const code=await create(host,game);
      const guest=await context.newPage();
      await guest.goto(baseURL+'/?room='+code);
      await guest.getByRole('textbox',{name:'Seu apelido'}).fill('Lia');
      await guest.getByRole('button',{name:'Entrar na sala',exact:true}).click();
      await host.getByRole('button',{name:'Aprovar Lia',exact:true}).click();
      await host.getByRole('button',{name:'Iniciar partida',exact:true}).click();

      const ownCharacter=host.getByRole('button',{name:game==='Bingo'?/Ver (jogador|cartelas de) Aurora/:'Perfil de Aurora'});
      const ownMenu=host.getByRole('dialog',{name:game==='Bingo'?'Aurora':'Minhas reações',exact:true});
      await ownCharacter.click();
      const phrases=ownMenu.getByRole('group',{name:'Frases rápidas'});
      for(const phrase of ['TE PEGUEI','DROGA','SAFADO','GANHEI','HAHA','ACHEI FACIL']) {
        await expect(phrases.getByRole('button',{name:phrase,exact:true})).toBeVisible();
      }
      await phrases.getByRole('button',{name:'TE PEGUEI',exact:true}).click();
      await expect(ownMenu).toHaveCount(0);
      await expect(guest.locator('.table-bubble[data-quick=true]')).toHaveText('TE PEGUEI');

      await ownCharacter.click();
      const emotes=ownMenu.getByRole('group',{name:'Emotes'});
      await expect(emotes.getByRole('button',{name:'Tristeza',exact:true})).toBeVisible();
      await expect(emotes.getByRole('button',{name:'Raiva',exact:true})).toBeVisible();
      await emotes.getByRole('button',{name:'Feliz',exact:true}).click();
      await expect(host.locator('.table-bubble[data-text=false]')).toHaveText('😄');
      await expect(guest.locator('.table-bubble[data-text=false]')).toHaveText('😄');
    }finally{await context.close();}
  });
}

test('configura ordem manual, 7 segundos e reorganiza as cartas sem jogá-las',async({page})=>{
  await create(page,'Última Runa');
  await page.getByText('Personagens do anfitrião',{exact:true}).click();
  await page.getByRole('textbox',{name:'Personagem do anfitrião',exact:true}).fill('Guarda');
  await page.getByRole('button',{name:'Adicionar personagem',exact:true}).click();
  await page.getByRole('tab',{name:'Jogo e regras',exact:true}).click();
  await page.getByRole('combobox',{name:'Ordem dos assentos'}).selectOption('manual');
  await page.getByRole('button',{name:'Aplicar lugares e apostas'}).click();
  await page.getByText('Personalizar regras da Última Runa',{exact:true}).click();
  await expect(page.getByRole('spinbutton',{name:/Tempo por turno/})).toHaveValue('7');
  await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();
  await expect(page.locator('.rune-direction-orbit')).toBeVisible();
  await page.getByRole('button',{name:'Organizar mão'}).click();
  const cards=page.locator('.rune-hand-card');
  const first=await cards.first().getAttribute('data-card-id');
  const second=await cards.nth(1).getAttribute('data-card-id');
  await cards.first().click();
  await cards.nth(1).click();
  await expect(cards.first()).toHaveAttribute('data-card-id',second!);
  await expect(cards.nth(1)).toHaveAttribute('data-card-id',first!);
  await expect(cards).toHaveCount(7);
});

test('coloca as quatro cartelas do Bingo na mesma linha',async({page})=>{
  await create(page,'Bingo');
  await page.getByRole('tab',{name:'Jogo e regras',exact:true}).click();
  await page.getByLabel('Cartelas de Aurora',{exact:true}).selectOption('4');
  await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();
  await page.getByRole('button',{name:'Lado a lado',exact:true}).click();
  const tickets=page.locator('.bingo-card-pair .bingo-ticket');
  await expect(tickets).toHaveCount(4);
  const layout=await tickets.evaluateAll(cards=>{
    const row=cards[0]?.closest('.bingo-card-pair');
    if(!row) return null;
    return {rows:new Set(cards.map(card=>Math.round(card.getBoundingClientRect().top))).size,
      allVisible:cards.every(card=>card.getBoundingClientRect().right<=row.getBoundingClientRect().right+1)};
  });
  expect(layout).toEqual({rows:1,allVisible:true});
});

test('21 oferece pré-escolha de cinco segundos no fluxo padrão',async({page})=>{
  await create(page,'21');
  await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();
  await expect(page.getByTestId('turn-status')).toHaveText('Escolha inicial de todos');
  const plan=page.getByRole('group',{name:'Escolha inicial'});
  await plan.getByRole('button',{name:'Parar',exact:true}).click();
  await expect(plan.getByRole('button',{name:'Parar',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.getByTestId('turn-status')).toContainText(/Vitória|Empate|Derrota/,{timeout:9000});
});

async function trackTurnNotices(page:Page) {
  await page.addInitScript(()=>{
    const setValue=AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime=function(value,time) {
      if(value===1397) document.documentElement.dataset.turnNotices=String(Number(document.documentElement.dataset.turnNotices??0)+1);
      return setValue.call(this,value,time);
    };
  });
}

test('Última Runa Fast combina em sequência, mostra PO e toca o aviso só para quem joga',async({page:host,browser,baseURL})=>{
  const context=await browser.newContext();
  try{
    const guest=await context.newPage();
    await Promise.all([trackTurnNotices(host),trackTurnNotices(guest)]);
    const code=await create(host,'Última Runa');
    await guest.goto(baseURL+'/?room='+code);
    await guest.getByRole('textbox',{name:'Seu apelido'}).fill('Lia');
    await guest.getByRole('button',{name:'Entrar na sala',exact:true}).click();
    await host.getByRole('button',{name:'Aprovar Lia',exact:true}).click();
    await host.getByRole('tab',{name:'Jogo e regras',exact:true}).click();
    await host.getByLabel('Preset da Última Runa',{exact:true}).selectOption('fast');
    await host.getByLabel('Ajuda: Sequências de qualquer cor',{exact:true}).click();
    await expect(host.getByText('A primeira carta deve servir na mesa',{exact:false})).toBeVisible();
    await host.getByRole('checkbox',{name:'Cartas iguais da mesma cor'}).uncheck();
    await host.getByRole('button',{name:'Aplicar regras da Última Runa'}).click();
    await expect(host.getByRole('checkbox',{name:'Cartas iguais da mesma cor'})).not.toBeChecked();
    await host.getByRole('combobox',{name:'Ordem dos assentos'}).selectOption('manual');
    await host.getByRole('combobox',{name:'Apostas · Última Runa'}).selectOption('on');
    await host.getByRole('button',{name:'Aplicar lugares e apostas'}).click();
    await host.getByRole('button',{name:'Iniciar partida',exact:true}).click();
    await expect(host.getByTestId('viewer-seat').getByText('190 PO')).toBeVisible();
    await expect(guest.getByTestId('player-seat').getByText('190 PO')).toBeVisible();
    await expect(host.locator('html')).toHaveAttribute('data-turn-notices','1');
    await expect(guest.locator('html')).not.toHaveAttribute('data-turn-notices','1');
    await host.getByRole('button',{name:'Combinar cartas',exact:true}).click();
    for(const name of ['1 de Vermelho','2 de Azul','3 de Verde']) await host.getByRole('button',{name:'Selecionar '+name,exact:true}).click();
    await host.getByRole('button',{name:'Jogar 3 cartas',exact:true}).click();
    await expect(guest.getByTestId('discard-turn')).toHaveText('Sua vez');
    await expect(guest.getByTestId('rune-top')).toHaveAttribute('aria-label','Descarte: 3 de Verde');
    await expect(guest.locator('html')).toHaveAttribute('data-turn-notices','1');
    await expect(host.locator('html')).toHaveAttribute('data-turn-notices','1');
    const toggle=host.getByRole('button',{name:'Chat e reações',exact:true});
    await expect(toggle).toBeInViewport();
    const box=await toggle.boundingBox();
    const viewport=host.viewportSize()!;
    expect(box!.x).toBeLessThan(50);
    expect(viewport.height-box!.y-box!.height).toBeLessThan(35);
  }finally{await context.close();}
});
