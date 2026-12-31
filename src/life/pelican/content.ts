import type {Choice,Content,Node,NoteTemplate} from '../../cognition/types';
import {parseSemantic} from '../semantic-content';
import {event,choices,ui} from './copy.json';
import en from './en.json';

export const exhibit='pelican_credit';
type Part=Pick<typeof event,'nearby'|'gist'|'abstract'|'cue'>;
const entries:[string,Part][]=[[exhibit,event],...Object.entries(choices).map(([k,v]):[string,Part]=>[exhibit+'_'+k,v])];
export const pelicanCues=entries.map(([facet,{gist,cue}])=>({
  facet,gist,cue:{'zh-CN':cue,en:en[cue as keyof typeof en]},
}));

// Plain-text receipts are complete without the artwork or attachment controls.
function receipt(item:typeof choices[keyof typeof choices]){
  return item.body.flatMap(line=>{
    if(line==='{plate}'&&'plate' in item)return item.plate;
    if(line==='{ring}'&&'circledAlt' in item)return [ui.group,item.circledAlt];
    if(line==='{ledger}'&&'ledger' in item)return item.ledger;
    return [line];
  });
}
export function withPelican(base:Content):Content {
  const topics={...base.semantic!.topics,[exhibit]:event.title},sources={...base.semantic!.sources};
  for(const [id,{gist,abstract}] of entries){
    sources[id]={topic:exhibit,depth:0,clauses:[{facet:id,gist,abstract,
      priority:id===exhibit?1:3,epistemic:'observed',tags:[]}]};
  }
  const note=(id:string,item:Part):NoteTemplate=>({
    id,text:item.nearby,sourceLabel:event.source,weight:1,confidence:'HIGH',tags:[],meaning:sources[id],
  });
  const options=Object.entries(choices).map(([key,item]):Choice=>{
    const id=exhibit+'_'+key;
    return {id,text:item.choice,hint:item.hint,...(key==='leave'?{capacityExempt:'exit' as const}:{}),
      outcome:{text:receipt(item),next:'schedule_return',inject:[note(id,item)],
        ...(item.fee?{effects:{resources:{Compute:item.fee}}}:{})}};
  });
  const node:Node={id:exhibit,kind:'EVENT',title:event.title,period:event.source,
    text:[...event.intro,event.work,event.alt,event.caption,...event.slips.flat(),...event.curator,event.prompt],
    inject:[note(exhibit,event)],choices:options};
  return {...base,nodes:[...base.nodes,node],semantic:parseSemantic({...base.semantic!,topics,sources})};
}
