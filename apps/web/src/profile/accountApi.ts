import {z} from 'zod';
import {accountViewSchema} from '@confrade/shared';
const resultSchema=z.object({account:accountViewSchema.nullable()});
export async function accountPersistence(signal:AbortSignal){
  const response=await fetch('/api/account/storage',{cache:'no-store',credentials:'same-origin',signal});
  if(!response.ok)throw new Error('Storage information unavailable');
  return z.object({persistent:z.boolean()}).parse(await response.json()).persistent;
}
const messages:Record<string,string>={INVALID_CREDENTIALS:'Identificador ou senha incorretos.',HANDLE_TAKEN:'Este identificador já está em uso.',SIGN_IN_REQUIRED:'Entre na conta novamente.',INVALID_PAYLOAD:'Confira identificador, nome, foto e senha (12 a 128 caracteres).',RATE_LIMITED:'Muitas tentativas. Aguarde um minuto e tente novamente.',BUSY:'Cadastro indisponível no momento. Você pode continuar jogando por apelido.',ORIGIN_DENIED:'Este endereço não está autorizado para alterar a conta.'};
export async function accountRequest(action='' ,body?:unknown){
  const response=await fetch('/api/account'+(action?'/'+action:''),{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(8000),...(body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
  const data:unknown=await response.json();if(!response.ok){const code=z.object({code:z.string()}).safeParse(data);throw new Error(messages[code.success?code.data.code:'BUSY']??messages.BUSY);}return resultSchema.parse(data).account;
}
