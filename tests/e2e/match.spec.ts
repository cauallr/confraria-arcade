import { test,expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import {useFixedTable} from './table-fixtures.js';
async function create(page:Page) {await useFixedTable(page);await page.goto('/');await expect(page.getByTestId('connection-status')).toHaveText('Conectado');await page.getByRole('button',{name:'Jogar 21',exact:true}).click();await page.getByRole('textbox',{name:'Seu apelido'}).fill('Mestre');await page.getByRole('button',{name:'Criar sala',exact:true}).click();return (await page.getByTestId('room-code').innerText()).trim();}
async function settings(page:Page,preset:string) {await page.getByRole('tab',{name:'Jogo e regras'}).click();await page.getByRole('combobox',{name:'Preset do 21'}).selectOption(preset);await page.getByText('Personalizar regras',{exact:true}).click();}
async function apply(page:Page) {await page.getByRole('button',{name:'Aplicar regras',exact:true}).click();await expect(page.getByRole('button',{name:'Aplicar regras',exact:true})).toBeDisabled();}
async function addNpc(page:Page,name:string) {await page.getByText('Personagens do anfitrião',{exact:true}).click();await page.getByRole('textbox',{name:'Personagem do anfitrião',exact:true}).fill(name);await page.getByRole('button',{name:'Adicionar personagem',exact:true}).click();await expect(page.getByTestId('npc-row').filter({hasText:name})).toBeVisible();}

test('banca manual responde antes de o jogador terminar e devolve a vez',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});await create(page);await addNpc(page,'Guarda');await settings(page,'points');await page.getByRole('combobox',{name:'Controle da banca',exact:true}).selectOption('manual');await apply(page);
  await page.getByRole('tab',{name:'Jogadores',exact:false}).click();await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();await page.getByRole('button',{name:'Parar',exact:true}).click();
  await expect(page.getByTestId('own-hand')).toContainText('16');await page.getByRole('button',{name:'Pedir carta',exact:true}).click();await expect(page.getByTestId('turn-status')).toContainText('banca');
  await page.getByRole('button',{name:'Revelar banca',exact:true}).click();await page.getByRole('button',{name:'Parar banca',exact:true}).click();
  await expect(page.getByTestId('own-hand')).toContainText('20');await expect(page.getByRole('button',{name:'Pedir carta',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Parar',exact:true}).click();await expect(page.getByTestId('turn-status')).toContainText('Vitória');
});

test('competitivo personalizável termina entre dois clientes, sem apostas',async({page:host,browser,baseURL})=>{
  const context=await browser.newContext({viewport:{width:915,height:412},hasTouch:true});const guest=await context.newPage();
  try {
    const code=await create(host);await guest.goto(`${baseURL}/?room=${code}`);await expect(guest.getByTestId('connection-status')).toHaveText('Conectado');await guest.getByRole('textbox',{name:'Seu apelido'}).fill('Bardo');await guest.getByRole('button',{name:'Entrar na sala',exact:true}).click();await host.getByRole('button',{name:'Aprovar Bardo',exact:true}).click();
    await settings(host,'competitive');await host.getByRole('spinbutton',{name:'Quantidade de rodadas',exact:true}).fill('1');await host.getByRole('spinbutton',{name:'Pontos por vitória',exact:true}).fill('9');await apply(host);
    await guest.getByRole('tab',{name:'Jogo e regras'}).click();await guest.getByText('Personalizar regras',{exact:true}).click();await expect(guest.getByRole('spinbutton',{name:'Pontos por vitória',exact:true})).toHaveValue('9');await expect(guest.getByRole('spinbutton',{name:'Pontos por vitória',exact:true})).toBeDisabled();
    await host.getByRole('tab',{name:'Jogadores',exact:false}).click();await host.getByRole('button',{name:'Iniciar partida',exact:true}).click();await expect(host.locator('.dealer-area')).toHaveCount(0);
    await host.getByRole('button',{name:'Parar',exact:true}).click();await expect(guest.getByTestId('turn-status')).toHaveText('Sua vez');await guest.getByRole('button',{name:'Parar',exact:true}).click();
    await expect(host.getByTestId('match-status')).toContainText('Vencedor: Mestre');await expect(guest.getByTestId('match-status')).toContainText('Partida encerrada');await host.getByRole('button',{name:'Placar',exact:true}).click();await expect(host.getByRole('region',{name:'Placar da partida'})).toContainText('9 pontos');await host.getByRole('button',{name:'Detalhes',exact:true}).click();await host.getByRole('button',{name:'Voltar ao lobby',exact:true}).click();await expect(host.getByTestId('room-code')).toHaveText(code);
  } finally {await context.close();}
});

test('o anfitrião define a meta de pontos e o 21 encerra ao alcançá-la', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await create(page);
  await addNpc(page,'Guarda');
  await page.getByRole('tab',{name:'Jogo e regras'}).click();
  await page.getByRole('combobox',{name:'Preset do 21'}).selectOption('competitive');
  await page.getByRole('combobox',{name:'Encerrar por',exact:true}).selectOption('target');
  await page.getByRole('spinbutton',{name:'Meta de pontos do 21'}).fill('2');
  await apply(page);
  await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();
  const stand = page.getByRole('button',{name:'Parar',exact:true});
  await stand.click();
  await expect(page.getByTestId('blackjack-hand-banner')).toContainText('Guarda');
  await stand.click();
  await expect(page.getByTestId('match-status')).toContainText('Vencedor: Mestre');
  await page.getByRole('button',{name:'Detalhes',exact:true}).click();
  await expect(page.getByRole('button',{name:'Voltar ao lobby',exact:true})).toBeVisible();
});

test('gold individual, dividir, dobrar e alternar personagem controlado pelo anfitrião',async({page},testInfo)=>{
  await create(page);await addNpc(page,'Ferreiro');await settings(page,'gold');await page.getByRole('combobox',{name:'Modalidade',exact:true}).selectOption('competitive');await page.getByRole('spinbutton',{name:'Quantidade de rodadas',exact:true}).fill('1');await page.getByRole('checkbox',{name:'Permitir dobrar',exact:false}).check();await page.getByRole('checkbox',{name:'Permitir dividir pares',exact:false}).check();await apply(page);
  await expect(page.getByRole('spinbutton',{name:'Gold inicial de Mestre',exact:true})).toHaveValue('');
  for(const [name,gold] of [['Mestre','100'],['Ferreiro','60']]) {const input=page.getByRole('spinbutton',{name:`Gold inicial de ${name}`,exact:true});await input.fill(gold!);await input.press('Tab');}
  await page.getByRole('tab',{name:'Jogadores',exact:false}).click();await expect(page.getByRole('button',{name:'Iniciar partida',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();
  await page.getByRole('button',{name:'Dividir par',exact:true}).click();await expect(page.getByTestId('blackjack-hand-banner')).toContainText('Ferreiro');
  await page.getByRole('combobox',{name:'Controlar mão',exact:true}).selectOption({label:'Mestre · você'});await expect(page.locator('.split-hand')).toHaveCount(2);await expect(page.getByRole('button',{name:'Dobrar',exact:true})).toBeDisabled();await page.locator('.animated-card').evaluateAll(async cards=>{await Promise.allSettled(cards.flatMap(card=>card.getAnimations()).map(animation=>animation.finished));});await page.screenshot({path:testInfo.outputPath('split-table.png')});const statusBox=await page.getByTestId('turn-status').boundingBox();const handsBox=await page.locator('.split-hands').boundingBox();expect(statusBox!.y+statusBox!.height).toBeLessThan(handsBox!.y);
  await page.getByRole('combobox',{name:'Controlar mão',exact:true}).selectOption({label:'Ferreiro · personagem'});await page.getByRole('button',{name:'Parar',exact:true}).click();await expect(page.getByTestId('blackjack-hand-banner')).toContainText('Mestre');await page.getByRole('button',{name:'Dobrar',exact:true}).click();await expect(page.locator('.current-split')).toContainText('Mão 2');await page.getByRole('button',{name:'Parar',exact:true}).click();
  await expect(page.getByTestId('match-status')).toContainText('Partida encerrada');await page.getByRole('button',{name:'Placar',exact:true}).click();const board=page.getByRole('region',{name:'Placar da partida'});await expect(board).toContainText('120 gold');await expect(board).toContainText('40 gold');await page.getByRole('button',{name:'Detalhes',exact:true}).click();await page.getByRole('button',{name:'Voltar ao lobby',exact:true}).click();await page.getByRole('tab',{name:'Jogo e regras'}).click();await expect(page.getByRole('spinbutton',{name:'Gold inicial de Mestre',exact:true})).toHaveValue('120');
});

test('banca manual, temporizador, intervenção e encerramento preservam resultado anterior',async({page})=>{
  await create(page);await settings(page,'points');await page.getByRole('spinbutton',{name:'Quantidade de rodadas',exact:true}).fill('2');await page.getByRole('spinbutton',{name:'Tempo por mão (segundos)',exact:false}).fill('30');await page.getByRole('combobox',{name:'Controle da banca',exact:true}).selectOption('manual');await apply(page);await page.getByRole('tab',{name:'Jogadores',exact:false}).click();await page.getByRole('button',{name:'Iniciar partida',exact:true}).click();
  await expect(page.getByRole('timer',{name:'Tempo da mão'})).toBeVisible();await expect(page.locator('.dealer-cards [data-revealed="false"]')).toHaveCount(1);await page.getByRole('button',{name:'Detalhes',exact:true}).click();await page.getByRole('button',{name:'Forçar parar a vez atual',exact:true}).click();await page.getByRole('button',{name:'Recolher detalhes'}).click();
  await expect(page.getByTestId('turn-status')).toHaveText('Vez da banca');await expect(page.locator('.dealer-cards [data-revealed="false"]')).toHaveCount(1);await page.getByRole('button',{name:'Revelar banca',exact:true}).click();await page.getByRole('button',{name:'Comprar para a banca',exact:true}).click();await page.getByRole('button',{name:'Finalizar banca',exact:true}).click();await expect(page.getByTestId('match-status')).toContainText('1 de 2');
  await page.getByRole('button',{name:'Próxima rodada',exact:true}).click();await page.getByRole('button',{name:'Detalhes',exact:true}).click();await page.getByRole('button',{name:'Encerrar partida',exact:true}).click();await expect(page.getByRole('dialog',{name:'Encerrar esta partida?'})).toBeVisible();await page.getByRole('button',{name:'Confirmar encerramento da partida',exact:true}).click();await expect(page.getByTestId('match-status')).toContainText('Partida encerrada');await page.getByRole('button',{name:'Recolher detalhes',exact:true}).click();await page.getByRole('button',{name:'Placar',exact:true}).click();await expect(page.getByRole('region',{name:'Placar da partida'})).toContainText('2 pontos');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});




