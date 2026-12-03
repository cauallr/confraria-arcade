import {z} from 'zod';
export const AVATAR_SIZE=96;
export function boundedJpeg(value:string):boolean {
  try {
    const bytes=Uint8Array.from(atob(value.slice('data:image/jpeg;base64,'.length)),c=>c.charCodeAt(0));
    if(bytes[0]!==255||bytes[1]!==216||bytes.at(-2)!==255||bytes.at(-1)!==217)return false;
    let offset=2;let found=false;
    while(offset+3<bytes.length){
      if(bytes[offset++]!==255)return false;while(bytes[offset]===255)offset++;
      const marker=bytes[offset++]!;if(marker===218||marker===217)return found;
      if(marker===1||(marker>=208&&marker<=215))continue;
      const length=(bytes[offset]!<<8)|bytes[offset+1]!;if(length<2||offset+length>bytes.length)return false;
      if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){
        if(length<8)return false;const h=(bytes[offset+3]!<<8)|bytes[offset+4]!;const w=(bytes[offset+5]!<<8)|bytes[offset+6]!;
        if(w<1||h<1||w>AVATAR_SIZE||h>AVATAR_SIZE||w!==h)return false;found=true;
      }
      offset+=length;
    }
    return false;
  }catch{return false;}
}
export const avatarDataSchema=z.string().max(12_000).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/).refine(boundedJpeg,'Miniatura JPEG inválida');
export const avatarIdSchema=z.string().regex(/^[a-f0-9]{64}$/);
