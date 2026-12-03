import type {ReactNode} from 'react';
export function HandRecap({name,label,children,onClose}:{name:string;label:string;children:ReactNode;onClose:()=>void}){
  return <aside className="hand-recap" data-testid="hand-recap" aria-label={'Última jogada de '+name}><header><span>ÚLTIMA JOGADA</span><button type="button" aria-label="Recolher última jogada" onClick={onClose}>×</button></header><strong>{name}</strong><p>{label}</p><div className="recap-cards">{children}</div></aside>;
}
