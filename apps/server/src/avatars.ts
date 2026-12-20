import {createHash} from 'node:crypto';
import {avatarDataSchema} from '@confrade/shared';
/** Public room portraits are immutable thumbnails, never repeated in every room snapshot. */
export class AvatarStore {
  private readonly images=new Map<string,Buffer>();
  put(data:string):string|null {
    avatarDataSchema.parse(data);const bytes=Buffer.from(data.slice(data.indexOf(',')+1),'base64');const id=createHash('sha256').update(bytes).digest('hex');
    if(!this.images.has(id)){if(this.images.size>=2048)return null;this.images.set(id,bytes);}return id;
  }
  get(id:string){return this.images.get(id);}
  entries(){return this.images.entries();}
}
