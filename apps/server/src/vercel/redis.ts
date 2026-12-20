export class RedisRest {
  private readonly url: string;
  private readonly token: string;
  private readonly namespace: string;

  constructor(url: string, token: string, namespace: string) {
    this.url = url;
    this.token = token;
    this.namespace = namespace;
  }

  key(part: string) { return this.namespace + ':' + part; }

  async command<T>(...command: (string | number)[]): Promise<T> {
    const response = await fetch(this.url, {
      method: 'POST',
      headers: {Authorization: 'Bearer ' + this.token, 'Content-Type': 'application/json'},
      body: JSON.stringify(command),
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) throw new Error('Redis request failed');
    const data = await response.json() as {result: T; error?: string};
    if (data.error) throw new Error('Redis command failed');
    return data.result;
  }

  eval<T>(script: string, keys: string[], ...args: (string | number)[]) {
    return this.command<T>('EVAL', script, keys.length, ...keys, ...args);
  }

  async allow(key: string, limit: number, milliseconds: number) {
    return await this.eval<number>(
      "local n = redis.call('INCR', KEYS[1]); if n == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end; return n",
      [this.key('rate:' + key)], milliseconds,
    ) <= limit;
  }
}
