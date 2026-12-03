import { networkInterfaces } from 'node:os';
import type { NetworkInterfaceInfo } from 'node:os';

export function getLanUrls(port: number, interfaces: NodeJS.Dict<NetworkInterfaceInfo[]> = networkInterfaces()): string[] {
  return [...new Set(Object.values(interfaces).flatMap((entries) =>
    (entries ?? []).filter((entry) => entry.family === 'IPv4' && !entry.internal)
      .map((entry) => `http://${entry.address}:${port}`),
  ))];
}
