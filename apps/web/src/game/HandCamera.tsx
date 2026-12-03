import type {CSSProperties,ReactNode} from 'react';
import type {HandPhase} from './handPresentation.js';
export function HandCamera({children,phase,direction,serial}:{children:ReactNode;phase:HandPhase;direction:number;serial:number}){
  return <div className="table-camera" data-sequence={serial} data-phase={phase} style={{'--camera-direction':direction} as CSSProperties}>{children}</div>;
}
