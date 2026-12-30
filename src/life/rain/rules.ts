import {positions,sample,returns,view} from './copy.json';

export type Stop=keyof typeof positions;
export interface View {stop:Stop; weather:boolean}
export const stops:Stop[]=['inside','edge','outside'];
export const rental='rain_rent',cart='rain_cart';
export const returnId=({stop,weather}:View,save:boolean)=>
  `rain_${stop}_${weather?'on':'off'}_${save?'sample':'only'}`;
// The uncommitted cart can move freely between all three stops. Only these
// final exposures are valid return commands. Never accept supplied waveforms.
export const exposures=stops.flatMap(stop=>[true,false].flatMap(weather=>[false,true].map(save=>({
  stop,weather,save,id:returnId({stop,weather},save),weight:save?12:1,
}))));
export function sampleBody(stop:Stop){
  const p=positions[stop];
  const row=(pad:string,data:string)=>sample.row.replace('{pad}',pad).replace('{trace}',
    [...data].map(n=>sample.symbols[n as keyof typeof sample.symbols]).join(''));
  return [returns.sampleHeader.replace('{position}',p.position),row(view.front,p.front),row(view.rear,p.rear)].join('\n');
}
export const sampleShort=(used:number,capacity:number)=>Math.max(0,used+12-capacity);

// Only the original created by this still-pending handback is eligible.
export function pendingSample(s:import('../../cognition/types').State){
  const i=s.instance;
  if(i.nodeId!==cart||i.phase!=='resolution')return;
  const h=s.history.at(-1);
  if(!h?.resolution?.next||h.id!==i.pendingId||h.resolution.title!==returns.sample||h.command.type!=='choose')return;
  const choice=h.command.choiceId;
  const v=exposures.find(e=>e.save&&e.id===choice);
  if(!v||h.sourceId!==cart+'/'+choice)return;
  const id='rain_'+v.stop+'_sample';
  if(!h.changes.contextAddedIds.includes(id))return;
  return i.context.items.find(item=>item.id===id&&!item.memoryId&&item.historyId===h.id&&item.sourceId===h.sourceId
    &&item.weight===v.weight&&item.sourceLabel===returns.source&&item.text===sampleBody(v.stop));
}
