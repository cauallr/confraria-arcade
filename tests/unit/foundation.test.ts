import { describe, expect, it } from 'vitest';
import { pingRequestSchema, pingResponseSchema } from '@confrade/shared';
import { readConfig } from '../../apps/server/src/config.js';
import { getLanUrls } from '../../apps/server/src/network.js';
import { createRequestId } from '../../apps/web/src/connection.js';
import type { NetworkInterfaceInfo } from 'node:os';

describe('contrato de conectividade', () => {
  it('gera UUIDs compatíveis inclusive em HTTP LAN', () => {
    const ids = Array.from({ length: 100 }, createRequestId);
    expect(new Set(ids).size).toBe(100);
    for (const requestId of ids) expect(pingRequestSchema.safeParse({ requestId }).success).toBe(true);
  });
  it.each([null, {}, { requestId: 'invalid' }, { requestId: createRequestId(), secret: 'extra' }])('rejeita entrada inválida: %j', (payload) => {
    expect(pingRequestSchema.safeParse(payload).success).toBe(false);
  });
  it('rejeita resposta incompatível', () => {
    expect(pingResponseSchema.safeParse({ ok: true, requestId: createRequestId(), serverTime: 'bad' }).success).toBe(false);
  });
});
describe('configuração e descoberta LAN', () => {
  it('escuta por padrão em todas as interfaces', () => {
    expect(readConfig({})).toMatchObject({ HOST: '0.0.0.0', PORT: 3001, WEB_PORT: 5173 });
  });
  it.each(['0', '65536', 'abc', '1.5', ''])('rejeita porta inválida %j', (PORT) => {
    expect(() => readConfig({ PORT })).toThrow('Configuração inválida: PORT');
  });
  it('filtra loopback e IPv6, remove duplicados e preserva porta', () => {
    const entry = (address: string, family: 'IPv4' | 'IPv6', internal = false): NetworkInterfaceInfo => {
      const common = { address, internal, netmask: '', mac: '', cidr: null };
      return family === 'IPv6' ? { ...common, family, scopeid: 0 } : { ...common, family };
    };
    expect(getLanUrls(5000, { lo: [entry('127.0.0.1', 'IPv4', true)], wifi: [entry('192.168.1.10', 'IPv4'), entry('::1', 'IPv6')], duplicate: [entry('192.168.1.10', 'IPv4')], missing: undefined })).toEqual(['http://192.168.1.10:5000']);
  });
  it('aceita máquina sem interface LAN', () => { expect(getLanUrls(5173, {})).toEqual([]); });
});
