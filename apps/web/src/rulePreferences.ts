import {rulePreferencesSchema} from '@confrade/shared';
import type {RulePreferences} from '@confrade/shared';
const key='confrade.rules.v1';
export function readRulePreferences():RulePreferences|undefined {
  try {const parsed=rulePreferencesSchema.safeParse(JSON.parse(localStorage.getItem(key)??'null'));return parsed.success?parsed.data:undefined;}catch{return undefined;}
}
export function saveRulePreferences(preferences:RulePreferences):boolean {
  try {localStorage.setItem(key,JSON.stringify(rulePreferencesSchema.parse(preferences)));return true;}catch{return false;}
}
