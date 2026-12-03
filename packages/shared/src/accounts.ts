import {z} from 'zod';
import {avatarDataSchema} from './avatar.js';
import {nicknameSchema} from './rooms.js';

export const accountHandleSchema=z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,24}$/);
export const accountPasswordSchema=z.string().min(12).max(128);
export const accountProfileSchema=z.object({nickname:nicknameSchema,portrait:avatarDataSchema.nullable()}).strict();
export const accountCredentialsSchema=z.object({handle:accountHandleSchema,password:accountPasswordSchema}).strict();
export const accountRegistrationSchema=accountCredentialsSchema.extend({profile:accountProfileSchema});
export const accountViewSchema=z.object({handle:accountHandleSchema,profile:accountProfileSchema}).strict();
export type AccountProfile=z.infer<typeof accountProfileSchema>;
export type AccountView=z.infer<typeof accountViewSchema>;
