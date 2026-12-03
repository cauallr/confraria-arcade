import {describe,it,expect} from 'vitest';
import {advancePresentation,HAND_TIMING,initialPresentation,reconcilePresentation} from '../../apps/web/src/game/handPresentation.js';
import type {HandIntent} from '../../apps/web/src/game/handPresentation.js';
const intent:HandIntent={scope:'room/round',target:'npc',allowed:['me','npc','other'],enabled:true,automatic:true,keepCurrent:false};
describe('ritmo visual das mãos sem guardar cartas',()=>{
  it('assume a próxima mão imediatamente e conserva somente a identidade do resumo',()=>{
    const moving=reconcilePresentation(initialPresentation(intent.scope,'me'),intent);expect(moving).toMatchObject({displayed:'npc',requested:'npc',outgoing:'me',phase:'moving'});expect(HAND_TIMING.settling).toBeGreaterThan(0);
    const recap=advancePresentation(moving);expect(recap).toMatchObject({displayed:'npc',phase:'settling',outgoing:'me'});expect(advancePresentation(recap)).toMatchObject({phase:'ready',outgoing:null});
  });
  it('atualizações rápidas substituem o destino sem reiniciar a espera',()=>{
    const hold=reconcilePresentation(initialPresentation(intent.scope,'me'),intent);const next=reconcilePresentation(hold,{...intent,target:'other'});expect(next.displayed).toBe('other');expect(next.outgoing).toBe('npc');expect(advancePresentation(advancePresentation(next)).displayed).toBe('other');
  });
  it('cancela imediatamente ao perder autorização, desconectar ou mudar rodada',()=>{
    const hold=reconcilePresentation(initialPresentation(intent.scope,'me'),intent);
    expect(reconcilePresentation(hold,{...intent,allowed:['npc']})).toMatchObject({displayed:'npc',outgoing:null});expect(reconcilePresentation(hold,{...intent,enabled:false})).toMatchObject({displayed:null,phase:'ready',outgoing:null});expect(reconcilePresentation(hold,{...intent,scope:'new/round'})).toMatchObject({displayed:'npc',phase:'ready',outgoing:null});
  });
  it('consulta manual move sem espera de resultado e pode ser cancelada',()=>{
    const moving=reconcilePresentation(initialPresentation(intent.scope,'me'),{...intent,automatic:false});expect(moving.phase).toBe('moving');expect(reconcilePresentation(moving,{...intent,target:'me',automatic:false})).toMatchObject({displayed:'me'});
  });
  it('resultado final conserva a última mão e divisão assume a mão atual sem aguardar a câmera',()=>{
    expect(reconcilePresentation(initialPresentation(intent.scope,'npc'),{...intent,target:'me',keepCurrent:true}).displayed).toBe('npc');
    const split=reconcilePresentation(initialPresentation(intent.scope,'me:0'),{...intent,target:'me:1',allowed:['me:0','me:1']});expect(split.displayed).toBe('me:1');expect(split.outgoing).toBe('me:0');
  });
});
