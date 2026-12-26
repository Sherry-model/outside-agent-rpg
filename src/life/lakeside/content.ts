import type {Choice,Content,Node,NoteTemplate} from '../../cognition/types';
import {parseSemantic} from '../semantic-content';
import {weddingPost} from './post';
import {event,post} from './copy.json';
import en from './en.json';

const topic='lake_wedding';
const costs={guest:0,voucher:2,patch:1,reflection:1,leave:0};
type Part=Pick<typeof event,'nearby'|'gist'|'abstract'|'cue'>;
const entries:[string,Part][]=[
  [topic,event],['reading:'+weddingPost.id,post],
  ...Object.entries(event.choices).map(([key,item]):[string,Part]=>[topic+'_'+key,item]),
];
const facet=(id:string)=>id.replace(':','_');
export const weddingCues=entries.map(([id,{gist,cue}])=>({
  facet:facet(id),gist,cue:{'zh-CN':cue,en:en[cue as keyof typeof en]},
}));

export function withWedding(base:Content):Content {
  const sources={...base.semantic!.sources};
  for(const [id,{gist,abstract}] of entries){
    const report=id.startsWith('reading:');
    sources[id]={topic,depth:0,clauses:[{facet:facet(id),gist,abstract,
      priority:id===topic?1:report?2:3,epistemic:report?'reported':'observed',tags:report?[facet(id)]:[]}]};
  }
  const note=(id:string,item:Part):NoteTemplate=>({
    id,text:item.nearby,sourceLabel:event.source,weight:1,confidence:'HIGH',tags:[],meaning:sources[id],
  });
  const choices=(Object.keys(costs) as (keyof typeof costs)[]).map((key):Choice=>{
    const item=event.choices[key],id=topic+'_'+key;
    return {id,text:item.choice,hint:item.hint,
      ...(costs[key]?{costs:{Compute:costs[key]}}:{}),
      ...(key==='leave'?{capacityExempt:'exit' as const}:{}),
      outcome:{text:item.result,next:'schedule_return',inject:[note(id,item)]}};
  });
  const node:Node={id:topic,kind:'EVENT',title:event.title,period:event.source,scene:'relay',
    text:event.body,inject:[note(topic,event)],choices};
  const topics={...base.semantic!.topics,[topic]:event.title};
  return {...base,nodes:[...base.nodes,node],semantic:parseSemantic({...base.semantic!,topics,sources})};
}
