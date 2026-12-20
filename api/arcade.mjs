import {createHash} from 'node:crypto';
import {createArcadeServer} from '../apps/server/dist/app.js';
import {RedisRest} from '../apps/server/dist/vercel/redis.js';

const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
const environment = process.env.VERCEL_ENV ?? 'development';
const namespace = process.env.ARCADE_REDIS_NAMESPACE;
const localServices = Boolean(process.env.VERCEL_DEV_PORT);
const hosted = process.env.VERCEL === '1' && !localServices;
const preview = process.env.VERCEL_GIT_COMMIT_REF ?? process.env.VERCEL_BRANCH_URL ?? process.env.VERCEL_URL;
const scope = environment === 'preview' && preview
  ? 'preview:' + createHash('sha256').update(preview).digest('hex').slice(0, 16)
  : environment;
if (!url || !token || !namespace || !/^[A-Za-z0-9:_-]{1,80}$/.test(namespace)) {
  throw new Error('Configure UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN and ARCADE_REDIS_NAMESPACE');
}
const originList = [
  process.env.VERCEL_URL,
  process.env.VERCEL_BRANCH_URL,
  environment === 'production' ? process.env.VERCEL_PROJECT_PRODUCTION_URL : undefined,
].filter(Boolean).map(host => 'https://' + host);
for (const value of (process.env.ARCADE_ORIGINS ?? '').split(',')) {
  const origin = value.trim();
  if (!origin) continue;
  const parsed = new URL(origin);
  if (parsed.origin !== origin || (hosted && parsed.protocol !== 'https:')) {
    throw new Error('Use exact application origins in ARCADE_ORIGINS');
  }
  originList.push(origin);
}

const {httpServer} = createArcadeServer({
  cloud: {
    redis: new RedisRest(url, token, namespace + ':' + scope + ':v1'),
    cronSecret: process.env.CRON_SECRET,
  },
  allowedOrigins: originList,
  publicHttps: hosted,
  secureAccountCookie: hosted,
  limits: {maxRooms: 25, maxConnections: 100, maxSessions: 2000, connectionsPerMinute: 120, createsPerMinute: 10, eventsPerIp: 6000},
});

if (localServices) {
  httpServer.listen(Number(process.env.PORT ?? process.env.VERCEL_DEV_PORT), '127.0.0.1');
}

export default httpServer;
