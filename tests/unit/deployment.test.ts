import {describe,it,expect} from 'vitest';
import {readConfig} from '../../apps/server/src/config.js';
import {deploymentOptions} from '../../apps/server/src/deployment.js';

const render={RENDER:'true',NODE_ENV:'production',RENDER_EXTERNAL_URL:'https://confraria.onrender.com',PORT:'10000'};
describe('isolamento da configuração de hospedagem',()=>{
  it('Render usa origem exata da plataforma, cookie seguro e memória, sem endereços LAN',()=>{
    const config=readConfig(render);expect(config).toMatchObject({ACCOUNT_STORAGE:'memory',ACCOUNT_COOKIE_SECURE:true,PORT:10000});
    expect(deploymentOptions(config,['http://192.168.1.3:10000'])).toEqual({allowedOrigins:['https://confraria.onrender.com'],lanUrls:[],publicHttps:true});
  });
  it.each(['','http://confraria.onrender.com','https://confraria.onrender.com/path','https://user:secret@confraria.onrender.com','https://confraria.onrender.com?x=1'])('recusa endereço público inválido sem revelar seus valores',RENDER_EXTERNAL_URL=>{
    expect(()=>readConfig({...render,RENDER_EXTERNAL_URL})).toThrow('RENDER_EXTERNAL_URL');
    try{readConfig({...render,RENDER_EXTERNAL_URL});}catch(e){expect(String(e)).not.toContain('secret');}
  });
  it('falha antes de iniciar com desenvolvimento, cookie inseguro ou origem HTTP no Render',()=>{
    expect(()=>readConfig({...render,NODE_ENV:'development'})).toThrow('NODE_ENV');expect(()=>readConfig({...render,ACCOUNT_COOKIE_SECURE:'false'})).toThrow('ACCOUNT_COOKIE_SECURE');expect(()=>readConfig({...render,ALLOWED_ORIGINS:'http://local.example'})).toThrow('ALLOWED_ORIGINS');
  });
  it('preserva o uso local e aceita domínio HTTPS adicional só quando configurado',()=>{
    expect(readConfig({})).toMatchObject({RENDER:false,ACCOUNT_STORAGE:'file',ACCOUNT_COOKIE_SECURE:false});
    expect(deploymentOptions(readConfig({}),['http://192.168.1.3:5173']).allowedOrigins).toContain('http://localhost:5173');
    expect(deploymentOptions(readConfig({...render,ALLOWED_ORIGINS:'https://mesa.example'}),[]).allowedOrigins).toEqual(['https://confraria.onrender.com','https://mesa.example']);
  });
});
