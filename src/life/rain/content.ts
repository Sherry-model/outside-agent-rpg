import type {Choice,Content,Node,NoteTemplate} from '../../cognition/types';
import {parseSemantic} from '../semantic-content';
import {cart,rental,exposures,sampleBody} from './rules';
import {entry,connect,positions,returns,sample} from './copy.json';
import en from './en.json';

const records=exposures.map(e=>{
  const p=positions[e.stop],cue=e.save?p.sampleCue:returns.onlyCue;
  const facet='rain_'+e.stop+(e.save?'_sample':'_only');
  return {...e,facet,gist:e.save?p.sampleGist:p.onlyGist,abstract:e.save?returns.sampleAbstract:returns.onlyAbstract,
    cue:{'zh-CN':cue,en:en[cue as keyof typeof en]}};
});
export const rainCues=records.filter(r=>r.weather);

export function withRain(base:Content):Content{
  const ad=base.nodes.find(n=>n.id==='days_cat')!,sources={...base.semantic!.sources};
  const rent:Choice={id:rental,text:entry.choice,hint:entry.hint,costs:{Compute:2},minCompute:3,
    outcome:{next:cart,text:[connect.paid]}};
  const node:Node={id:cart,title:connect.title,period:connect.paid,kind:'EVENT',text:connect.body,
    choices:records.map(({id,stop,save,weight,facet,gist,abstract}):Choice=>{
      const p=positions[stop];
      // Same experience for either weather setting. Fold with other encounters.
      sources[facet]={topic:'encounter',depth:0,clauses:[{facet,gist,abstract,priority:save?5:3,epistemic:'observed',tags:[]}]};
      const note:NoteTemplate={id:facet,text:save?sampleBody(stop):p.onlyNearby,weight,confidence:'HIGH',
        sourceLabel:save?returns.source:connect.source,tags:[],meaning:sources[facet]};
      const text=[p.ending,returns.returned,returns.disconnect];
      if(save)text.unshift(stop==='inside'?sample.blankSaved:returns.saved);
      return {id,text:save?returns.sample:returns.only,hint:connect.paid,...(!save?{capacityExempt:'exit' as const}:{}),
        outcome:{next:ad.choices[0].outcome!.next,text,inject:[note]}};
    })};
  const nodes=base.nodes.map(n=>n===ad?{...ad,choices:[...ad.choices,rent]}:n);
  return {...base,nodes:[...nodes,node],semantic:parseSemantic({...base.semantic!,sources})};
}
