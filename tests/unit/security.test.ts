import {describe,expect,it} from 'vitest';
import {allowedOrigin,securityLimitsSchema,WindowLimiter} from '../../apps/server/src/security.js';
import {readConfig} from '../../apps/server/src/config.js';
describe('perímetro de segurança E8',()=>{
  it('limita rajadas, não acumula ilimitadamente identidades e libera janela vencida',()=>{
    let now=0;const limiter=new WindowLimiter(()=>now,2);expect(limiter.allow('a',2,1000)).toBe(true);expect(limiter.allow('a',2,1000)).toBe(true);expect(limiter.allow('a',2,1000)).toBe(false);expect(limiter.allow('b',2,1000)).toBe(true);expect(limiter.allow('c',2,1000)).toBe(false);now=1000;expect(limiter.allow('c',2,1000)).toBe(true);limiter.forget('c');expect(limiter.allow('d',2,1000)).toBe(true);
  });
  it('origens são exatas e não aceitam substring, credenciais ou protocolo estranho',()=>{
    const origins=['http://192.168.1.3:5173','https://mesa.exemplo'];expect(allowedOrigin(origins[0],undefined,origins)).toBe(true);for(const origin of ['http://192.168.1.3:5173.evil','https://mesa.exemplo.evil','null','file://host','https://user@mesa.exemplo','https://mesa.exemplo/path'])expect(allowedOrigin(origin,undefined,origins)).toBe(false);expect(allowedOrigin(undefined,undefined,origins)).toBe(true);expect(allowedOrigin('http://localhost:5173','localhost:5173',undefined)).toBe(true);expect(allowedOrigin('http://evil','localhost:5173',undefined)).toBe(false);
  });
  it('limites e proxy inválidos falham sem ecoar valores do ambiente',()=>{
    expect(()=>securityLimitsSchema.parse({maxConnections:0})).toThrow();expect(()=>readConfig({MAX_ROOMS:'0'})).toThrow('MAX_ROOMS');expect(()=>readConfig({ALLOWED_ORIGINS:'https://user:secret@site'})).toThrow('ALLOWED_ORIGINS');expect(readConfig({ALLOWED_ORIGINS:'https://a.test, http://localhost:5173'}).ALLOWED_ORIGINS).toEqual(['https://a.test','http://localhost:5173']);
  });
});
