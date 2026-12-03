import {z} from 'zod';
import {avatarDataSchema,nicknameSchema} from '@confrade/shared';
import {saveNickname} from '../sessionStorage.js';
export const localProfileSchema=z.object({nickname:nicknameSchema,portrait:avatarDataSchema.nullable()}).strict();
export type LocalProfile=z.infer<typeof localProfileSchema>;
const key='confrade.profile.v1';
export function readLocalProfile():LocalProfile|null{try{const p=localProfileSchema.safeParse(JSON.parse(localStorage.getItem(key)??'null'));return p.success?p.data:null;}catch{return null;}}
export function saveLocalProfile(profile:LocalProfile){try{const p=localProfileSchema.parse(profile);localStorage.setItem(key,JSON.stringify(p));saveNickname(p.nickname);return true;}catch{return false;}}
export function clearLocalProfile(){try{localStorage.removeItem(key);return true;}catch{return false;}}
