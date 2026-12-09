import {test,expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import {useFixedTable} from './table-fixtures.js';
import {createRuna,addRuneNpc,RUNE_CHAIN} from './runa-helpers.js';

async function create21(page:Page){await useFixedTable(page);await page.goto('/');await expect(page.getByTestId('connection-status')).toHaveText('Conectado');await page.getByRole('button',{name:'Jogar 21',exact:true}).click();await page.getByRole('textbox',{name:'Seu apelido'}).fill('Mestre');await page.getByRole('button',{name:'Criar sala',exact:true}).click();return (await page.getByTestId('room-code').innerText()).trim();}
async function join(page:Page,baseURL:string|undefined,code:string,name:string){await page.goto(`${baseURL}/?room=${code}`);await page.getByRole('textbox',{name:'Seu apelido'}).fill(name);await page.getByRole('button',{name:'Entrar na sala',exact:true}).click();await expect(page.getByTestId('simple-lobby')).toBeVisible();}
async function ring(page:Page){return page.getByTestId('player-seat').evaluateAll(nodes=>nodes.map(node=>({id:node.getAttribute('data-player-id'),order:node.getAttribute('data-seat-order'),x:(node as HTMLElement).style.getPropertyValue('--seat-x'),y:(node as HTMLElement).style.getPropertyValue('--seat-y')})));}

test('21: modalidade explícita, somente 21 e cartas abertas também para espectador',async({page:host,browser,baseURL})=>{
  test.setTimeout(60000);const guestContext=await browser.newContext(),watchContext=await browser.newContext();const guest=await guestContext.newPage(),watch=await watchContext.newPage();
  try{
    const code=await create21(host);
    await join(guest,baseURL,code,'Bardo');await join(watch,baseURL,code,'Observador');await host.getByRole('button',{name:'Aprovar Bardo',exact:true}).click();
    await host.getByRole('tab',{name:'Jogo e regras'}).click();await host.getByRole('combobox',{name:'Modalidade',exact:true}).selectOption('competitive');await host.getByRole('combobox',{name:'Como vencer a rodada',exact:true}).selectOption('exact-21');await host.getByRole('combobox',{name:'Visibilidade das cartas',exact:true}).selectOption('open');await host.getByRole('button',{name:'Aplicar regras',exact:true}).click();await expect(host.getByRole('button',{name:'Aplicar regras',exact:true})).toBeDisabled();
    await host.getByRole('tab',{name:'Jogadores',exact:false}).click();await host.getByRole('button',{name:'Iniciar partida',exact:true}).click();await expect(host.locator('.dealer-area')).toHaveCount(0);await expect(watch.getByTestId('public-player-hands')).toHaveCount(2);await expect(guest.getByTestId('public-player-hands')).toHaveCount(1);await expect(watch.getByTestId('own-hand').locator('.playing-card')).toHaveCount(0);
    await host.getByRole('button',{name:'Parar',exact:true}).click();await expect(guest.getByTestId('turn-status')).toHaveText('Sua vez');await guest.getByRole('button',{name:'Parar',exact:true}).click();await expect(host.getByTestId('turn-status')).toHaveText('Empate');await expect(guest.getByTestId('turn-status')).toHaveText('Empate');
    await expect(watch.getByRole('button',{name:'Pedir carta',exact:true})).toHaveCount(0);
  }finally{await guestContext.close();await watchContext.close();}
});

test('Runa: ordem circular em duas perspectivas, inversão e destaque público da vez',async({page:host,browser,baseURL})=>{
  test.setTimeout(60000);const context=await browser.newContext();const guest=await context.newPage();
  try{
    const code=await createRuna(host);await join(guest,baseURL,code,'Bardo');await host.getByRole('button',{name:'Aprovar Bardo',exact:true}).click();await addRuneNpc(host,'Ferreiro');await addRuneNpc(host,'Guarda');await host.getByRole('button',{name:'Iniciar partida',exact:true}).click();await expect(host.getByTestId('discard-hand').locator('.rune-hand-card')).toHaveCount(7);
    expect((await ring(host)).map(p=>p.order)).toEqual(['2','3','4']);expect((await ring(guest)).map(p=>p.order)).toEqual(['3','4','1']);const before=await ring(host);
    await host.getByRole('button',{name:'Jogar Retorno de Vermelho',exact:true}).click();await expect(host.getByTestId('controlled-hand-banner')).toContainText('Guarda');
    const activeHost=host.locator('[data-testid="player-seat"].active-turn');const activeGuest=guest.locator('[data-testid="player-seat"].active-turn');await expect(activeHost).toHaveAttribute('data-seat-order','4');await expect(activeGuest).toHaveAttribute('data-seat-order','4');
    await expect.poll(()=>activeGuest.evaluate(node=>new DOMMatrix(getComputedStyle(node).transform).a)).toBeGreaterThan(1);expect(await ring(host)).toEqual(before);
    await guest.getByRole('button',{name:'Placar',exact:true}).click();const list=guest.locator('.seat-order-list');await expect(list.locator('li')).toHaveCount(4);await expect(list.locator('[aria-current="step"]')).toHaveAttribute('data-seat-order','4');await expect(list).toContainText('Guarda');
  }finally{await context.close();}
});

for(const motion of ['reduce','no-preference'] as const)test(`Runa: letreiro imediato (${motion}) e coringa assume a cor escolhida`,async({page},testInfo)=>{
  test.setTimeout(60000);await page.emulateMedia({reducedMotion:motion});await createRuna(page);await addRuneNpc(page,'Guarda');await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();
  for(let i=0;i<5;i++){await page.getByRole('button',{name:`Jogar ${RUNE_CHAIN[i]}`,exact:true}).click();await expect(page.locator('.rune-hand-card')).toHaveCount(6-i);}
  await page.getByRole('button',{name:'Última carta!',exact:true}).click();const banner=page.locator('[data-effect="announce"]');await expect(banner).toBeVisible();await expect(banner).toContainText('ÚLTIMA CARTA!');await expect(banner).toContainText('Mestre');await page.screenshot({path:testInfo.outputPath('last-card-banner.png')});
  await page.getByRole('button',{name:'Jogar Retorno de Vermelho',exact:true}).click();await expect(page.locator('.rune-hand-card')).toHaveCount(1);await expect(banner).toBeVisible();
  await page.getByRole('button',{name:'Jogar Coringa',exact:true}).click();const picker=page.getByRole('dialog',{name:'Escolha a próxima cor',exact:true});await expect(picker).toBeVisible();await picker.getByRole('button',{name:'Verde',exact:true}).click();await expect(picker).toHaveCount(0);
  await expect(page.getByTestId('rune-top').locator('[data-chosen-color="moss"]')).toBeVisible();await expect(page.getByTestId('discard-turn')).toContainText('venceu a rodada');await page.screenshot({path:testInfo.outputPath('wild-color.png')});
});
