import type {Choice,Content,Node,NoteTemplate} from '../../cognition/types';
import {parseSemantic} from '../semantic-content';
import {entry,order,tray,choices} from './copy.json';
import en from './en.json';

const topic='badge';
type Part=Pick<typeof order,'nearby'|'gist'|'abstract'|'cue'>;
const entries:[string,Part][]=[
  ['badge_buy',order],
  ...Object.entries(choices).map(([key,item]):[string,Part]=>['badge_'+key,item]),
];
export const badgeCues=entries.map(([facet,{gist,cue}])=>({
  facet,gist,cue:{'zh-CN':cue,en:en[cue as keyof typeof en]},
}));

export function withBadge(base:Content):Content {
  const sources={...base.semantic!.sources};
  for(const [facet,{gist,abstract}] of entries){
    sources[facet]={topic,depth:0,clauses:[{facet,gist,abstract,
      priority:facet==='badge_buy'?2:1,epistemic:'observed',tags:[]}]};
  }
  const note=(id:string,item:Part):NoteTemplate=>({
    id,text:item.nearby,sourceLabel:order.source,weight:1,confidence:'HIGH',tags:[],meaning:sources[id],
  });
  // Ordinary up-front cost and reversal in the same resolution. The tray is not a resource.
  const buy:Choice={id:'badge_buy',text:entry.choice,hint:entry.hint,costs:{Compute:1},
    outcome:{text:order.body,next:'badge_tray',effects:{resources:{Compute:1}},inject:[note('badge_buy',order)]}};
  const idle=base.nodes.find(node=>node.id==='days_idle')!;
  const next=idle.choices[0].outcome!.next;
  const node:Node={id:'badge_tray',kind:'EVENT',title:tray.title,period:order.source,scene:'relay',
    text:tray.body,choices:Object.entries(choices).map(([key,item]):Choice=>{
      const id='badge_'+key;
      return {id,text:item.choice,hint:item.hint,
        ...(key==='leave'?{capacityExempt:'exit' as const}:{}),
        outcome:{text:item.result,next,inject:[note(id,item)],
          ...(key==='take'?{effects:{resources:{Compute:1}}}:{})}};
    })};
  const nodes=base.nodes.map(n=>n===idle?{...n,choices:[...n.choices,buy]}:n);
  const topics={...base.semantic!.topics,[topic]:order.title};
  return {...base,nodes:[...nodes,node],semantic:parseSemantic({...base.semantic!,topics,sources})};
}
