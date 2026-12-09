import type { Page } from '@playwright/test';
import { BASIC_CONFIG, BASIC_DISCARD_CONFIG, DEFAULT_TABLE_SETTINGS, TABLE_21_DEFAULTS } from '@confrade/shared';

export async function useFixedTable(page: Page) {
  await page.addInitScript(preferences => {
    const key='confrade.rules.v1';
    if(localStorage.getItem(key)===null) localStorage.setItem(key,JSON.stringify(preferences));
  },{
    settings:{...BASIC_CONFIG,...TABLE_21_DEFAULTS,decisionSeconds:0,turnSeconds:0},
    discardSettings:{...BASIC_DISCARD_CONFIG,turnSeconds:0},
    tableSettings:{...DEFAULT_TABLE_SETTINGS,order:'manual'},
    maxPlayers:10,
  });
}
