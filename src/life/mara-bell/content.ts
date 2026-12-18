import type {Choice,Content,Node,NoteTemplate} from '../../cognition/types';
import {parseSemantic} from '../semantic-content';
import {scene,choices,memory} from './copy.json';

const topic='mara_bell';
function note(id:string,item:{nearby:string;gist:string},abstract:string):NoteTemplate{
  return {id,text:item.nearby,weight:1,confidence:'HIGH',sourceLabel:scene.source,tags:[],
    meaning:{topic,depth:0,clauses:[{facet:id,gist:item.gist,abstract,priority:id===topic?1:2,
      epistemic:'observed',tags:[]}]}};
}
export function withBell(base:Content):Content{
  const entry=note(topic,scene,scene.abstract);
  const sources:NonNullable<Content['semantic']>['sources']={...base.semantic!.sources,[topic]:entry.meaning!};
  const options=Object.entries(choices).map(([key,item]):Choice=>{
    const id=topic+'_'+key,result=note(id,item,memory.abstract);
    sources[id]=result.meaning!;
    return {id,text:item.choice,hint:item.hint,
      ...(key==='model'?{costs:{Compute:3},minCompute:4}:{}),
      ...(key==='leave'?{capacityExempt:'exit' as const}:{}),
      outcome:{text:item.result,next:'schedule_return',inject:[result],
        ...('echo' in item?{effects:{worldFlags:{[id]:true}}}:{})}};
  });
  const node:Node={id:topic,kind:'EVENT',title:scene.title,period:scene.source,scene:'relay',
    text:scene.body,inject:[entry],choices:options};
  return {...base,nodes:[...base.nodes,node],semantic:parseSemantic({...base.semantic!,
    topics:{...base.semantic!.topics,[topic]:scene.title},sources})};
}
