import type {readConfig} from './config.ts';

/** Trust platform environment, never Host or forwarded headers to discover the public origin. */
export function deploymentOptions(config:ReturnType<typeof readConfig>,localUrls:string[]){
  if(config.RENDER)return {
    lanUrls:[] as string[],
    allowedOrigins:[...new Set([new URL(config.RENDER_EXTERNAL_URL).origin,...config.ALLOWED_ORIGINS])],
    publicHttps:true,
  };
  const port=config.NODE_ENV==='production'?config.PORT:config.WEB_PORT;
  const lanUrls=localUrls.filter(url=>['0.0.0.0','::'].includes(config.HOST)||new URL(url).hostname===config.HOST);
  return {lanUrls,allowedOrigins:[...new Set([...lanUrls,'http://localhost:'+port,'http://127.0.0.1:'+port,...config.ALLOWED_ORIGINS])],publicHttps:false};
}
