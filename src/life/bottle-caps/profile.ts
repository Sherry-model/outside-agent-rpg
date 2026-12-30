import type {Choice,Content,NoteTemplate} from '../../cognition/types';
import type {ReadingProfile} from '../reading-threads/types';
import {decline,event,memory,positions,rootPost,routes,scenes} from './copy.json';
import en from './en.json';

export const table='bottle_caps';
export type Side=keyof typeof positions;
const methods=['sealed','copy'] as const;
const sources:ReadingProfile['semantic']['sources']={};
export const capCues:{facet:string;gist:string;cue:{'zh-CN':string;en:string}}[]=[];
function note(id:string,part:Pick<typeof event,'nearby'|'gist'|'abstract'|'cue'>,priority:number):NoteTemplate{
  const {nearby,gist,abstract,cue}=part;
  sources[id]={topic:table,depth:0,clauses:[{facet:id,gist,abstract,priority,epistemic:'observed',tags:[]}]};
  capCues.push({facet:id,gist,cue:{'zh-CN':cue,en:en[cue as keyof typeof en]}});
  return {id,text:nearby,sourceLabel:event.source,weight:1,confidence:'HIGH',tags:[]};
}
const choices:Choice[]=(['left','right'] as const).flatMap(side=>methods.map(method=>{
  const id=table+'_'+side+'_'+method,record=memory[method];
  // The profile contains the submission only. Materialize a single observation at commit.
  return {id,text:event.ui[method],hint:method==='copy'?event.ui.copyHint:event.ui.sealedHint,
    outcome:{next:'schedule_return',text:[positions[side][method==='sealed'?'seal':'send']],
      inject:[note(id,{...record,abstract:memory.abstract,nearby:record.gist},3)]}};
}));
const exit=table+'_decline';
choices.push({id:exit,text:event.ui.decline,hint:event.ui.declineHint,capacityExempt:'exit',
  outcome:{next:'schedule_return',text:decline.result,inject:[note(exit,decline,3)]}});
export const caps:ReadingProfile={
  id:'production',
  threads:[{id:table,rootPost,entry:table,maxScenes:1,phases:['settled','open'],channels:['public'],themeNodes:[],
    steps:{[table]:Object.fromEntries(choices.map(c=>[c.id,{remaining:0}]))}}],
  nodes:[{id:table,kind:'EVENT',title:event.title,period:event.source,text:event.body,inject:[note(table,event,2)],choices}],
  semantic:{topics:{[table]:event.title},sources},
};

// Separate deterministic draw, never advance the schedule or either dice stream.
// Mix a domain-separated seed, rejecting the six excess values before taking mod 10.
export function capDraw(seed:number){
  let x=seed;
  for(const c of table)x=Math.imul(x^c.charCodeAt(0),16777619);
  for(;;){
    x=(x+0x9e3779b9)>>>0;
    let z=Math.imul(x^(x>>>16),0x85ebca6b);
    z=Math.imul(z^(z>>>13),0xc2b2ae35);
    const n=(z^(z>>>16))>>>0;
    if(n<4294967290)return n%10;
  }
}
function expand(key:string){
  const [side,part]=key.split('.');
  return part?[positions[side as Side][part as keyof typeof positions.left]]:scenes[side as keyof typeof scenes];
}
export function observeCaps(base:Content,seed:number,id:string):Content{
  if(id===exit)return base;
  const draw=capDraw(seed);
  const route=routes.find(r=>id===table+'_'+r.guess+'_'+r.method&&r.values.includes(draw));
  if(!route)throw Error('没有这项选择。');
  return {...base,nodes:base.nodes.map(n=>n.id!==table?n:{...n,choices:n.choices.map(c=>c.id!==id?c:
    {...c,outcome:{...c.outcome!,text:route.parts.flatMap(expand),inject:[{...c.outcome!.inject![0],text:route.nearby}]}})})};
}
