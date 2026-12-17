import {DEFAULT_TABLE_SETTINGS,rulePreferencesSchema} from '@confrade/shared';
import type {RulePreferences} from '@confrade/shared';
const key='confrade.rules.v1';
export function readRulePreferences():RulePreferences|undefined {
  try {const saved=JSON.parse(localStorage.getItem(key)??'null');
    if(saved?.tableSettings?.bets)saved.tableSettings.bets={...DEFAULT_TABLE_SETTINGS.bets,...saved.tableSettings.bets};
    const parsed=rulePreferencesSchema.safeParse(saved);return parsed.success?parsed.data:undefined;}catch{return undefined;}
}
export function saveRulePreferences(preferences:RulePreferences):boolean {
  try {localStorage.setItem(key,JSON.stringify(rulePreferencesSchema.parse(preferences)));return true;}catch{return false;}
}
