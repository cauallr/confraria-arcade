import {test,expect} from '@playwright/test';
import {useFixedTable} from './table-fixtures.js';
import {createRuna,addRuneNpc} from './runa-helpers.js';

for(const game of ['21','Última Runa'])for(const players of [2,4,10])test(`${game}: composição com ${players} participantes em desktop e paisagem estreita`,async({page},info)=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  if(game==='Última Runa')await createRuna(page);else{await page.goto('/');await page.getByRole('button',{name:'Jogar 21',exact:true}).click();await page.getByRole('textbox',{name:'Seu apelido'}).fill('Mestre');await page.getByRole('button',{name:'Criar sala',exact:true}).click();}
  for(let i=1;i<players;i++)await addRuneNpc(page,'Personagem '+i);
  await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();await expect(page.getByTestId('player-seat')).toHaveCount(players-1);
  for(const viewport of [{width:1440,height:900},{width:915,height:412},{width:667,height:375}]){
    await page.setViewportSize(viewport);
    const primary=page.getByRole('button',{name:game==='21'?'Pedir carta':'Comprar carta',exact:true});await expect(primary).toBeInViewport({ratio:1});await expect(primary).toBeEnabled();
    const layout=await page.locator('.game-playfield').evaluate(stage=>{
      const box=stage.getBoundingClientRect();const rect=(el:Element)=>{const r=el.getBoundingClientRect();return {left:r.left-box.left,right:r.right-box.left,top:r.top-box.top,bottom:r.bottom-box.top};};
      return {width:box.width,height:box.height,seats:Array.from(stage.querySelectorAll('[data-testid="player-seat"]')).map(rect),hand:rect(stage.querySelector('[data-hand-player-id]')!),controls:rect(stage.querySelector('[data-testid="game-controls"]')!),center:rect(stage.querySelector('.rune-top,.dealer-area')!),announcement:rect(stage.querySelector('.announcement-wrap')!)};
    });
    for(const seat of layout.seats){expect(seat.left).toBeGreaterThanOrEqual(-1);expect(seat.right).toBeLessThanOrEqual(layout.width+1);expect(seat.top).toBeGreaterThanOrEqual(-1);expect(seat.bottom).toBeLessThanOrEqual(layout.height+1);}
    const labels=await page.locator('.table-seat .seat-nameplate').allInnerTexts();expect(labels.every(text=>text.trim().length>0)).toBe(true);expect(new Set(labels).size).toBe(players-1);
    for(let a=0;a<layout.seats.length;a++)for(let b=a+1;b<layout.seats.length;b++){const x=layout.seats[a]!,y=layout.seats[b]!;expect(x.left<y.right&&x.right>y.left&&x.top<y.bottom&&x.bottom>y.top).toBe(false);}
    expect(layout.center.bottom).toBeLessThan(layout.hand.top);if(game==='21')expect(layout.center.bottom).toBeLessThan(layout.announcement.top);expect(layout.hand.bottom).toBeLessThanOrEqual(layout.controls.top+1);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);await expect(page.getByTestId('table-motion')).toHaveAttribute('data-phase','idle');await page.screenshot({path:info.outputPath(`table-${viewport.width}.png`)});
  }
  expect(errors).toEqual([]);
});

test('mesa de taverna mantém ações válidas disponíveis durante a troca de NPC',async({page},info)=>{
  await createRuna(page);await addRuneNpc(page,'Ferreiro');await addRuneNpc(page,'Guarda');await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();
  await expect(page.locator('.tavern-runa')).toBeVisible();await expect(page.getByTestId('master-hand')).toHaveCount(3);await expect(page.getByRole('button',{name:'Comprar carta',exact:true})).toBeEnabled();
  const invalid=page.locator('.rune-hand-card.invalid-card:enabled').first();await invalid.click();await expect(page.locator('.card-feedback')).toContainText('Combine');await expect(page.locator('.rune-hand-card')).toHaveCount(7);
  await page.getByRole('button',{name:'Jogar Coringa',exact:true}).click();await page.getByRole('button',{name:'Vermelho',exact:true}).click();await expect(page.getByTestId('controlled-hand-banner')).toContainText('Você joga como Ferreiro');await expect(page.getByRole('button',{name:'Comprar carta',exact:true})).toBeEnabled();await expect(page.getByTestId('hand-recap')).toHaveCount(0);
  await page.screenshot({path:info.outputPath('tavern-runa.png')});expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});

test.beforeEach(async({page})=>{await useFixedTable(page);});

test('21 apresenta compra sem congelar a próxima mão',async({page},info)=>{
  await page.goto('/');await page.getByRole('button',{name:'Jogar 21',exact:true}).click();await page.getByRole('textbox',{name:'Seu apelido'}).fill('Mestre');await page.getByRole('button',{name:'Criar sala',exact:true}).click();await addRuneNpc(page,'Ferreiro');await page.getByRole('tab',{name:'Jogo e regras'}).click();await page.getByRole('combobox',{name:'Preset do 21'}).selectOption('competitive');await page.getByRole('button',{name:'Aplicar regras',exact:true}).click();await page.getByRole('tab',{name:'Jogadores',exact:false}).click();await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();
  await expect(page.getByTestId('own-hand')).toContainText('Seu total: 20');await page.getByRole('button',{name:'Pedir carta',exact:true}).click();await expect(page.getByTestId('blackjack-hand-banner')).toContainText('Você joga como Ferreiro');await expect(page.getByRole('button',{name:'Parar',exact:true})).toBeEnabled();await expect(page.getByTestId('hand-recap')).toHaveCount(0);await page.screenshot({path:info.outputPath('tavern-21.png')});
});
