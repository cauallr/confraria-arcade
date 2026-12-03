import {AVATAR_SIZE,avatarDataSchema} from '@confrade/shared';
/** Original files stay in the browser. Only a small, re-encoded square can be shared. */
export async function makePortrait(file:File):Promise<string>{
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)throw new Error('Escolha uma foto JPG, PNG ou WebP de até 5 MB.');
  const url=URL.createObjectURL(file);
  try{const image=new Image();image.src=url;await image.decode();if(!image.naturalWidth||!image.naturalHeight)throw new Error('Foto inválida');const canvas=document.createElement('canvas');canvas.width=canvas.height=AVATAR_SIZE;const context=canvas.getContext('2d');if(!context)throw new Error('Editor indisponível');const size=Math.min(image.naturalWidth,image.naturalHeight);context.fillStyle='#18263e';context.fillRect(0,0,AVATAR_SIZE,AVATAR_SIZE);context.drawImage(image,(image.naturalWidth-size)/2,(image.naturalHeight-size)/2,size,size,0,0,AVATAR_SIZE,AVATAR_SIZE);for(const quality of [.72,.55,.4]){const portrait=canvas.toDataURL('image/jpeg',quality);if(avatarDataSchema.safeParse(portrait).success)return portrait;}throw new Error('Não foi possível reduzir esta foto. Tente outra imagem.');}
  catch(error){throw new Error(error instanceof Error?error.message:'Não foi possível abrir a foto.',{cause:error});}
  finally{URL.revokeObjectURL(url);}
}
