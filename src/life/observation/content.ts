import type {Content,State,Choice} from '../../cognition/types';
import type {Meaning} from '../../cognition/semantic-types';
import {preview,study,days_structure as day} from './copy.json';
import en from './en.json';
import {comparison} from './retained';

const sources:Record<string,Meaning>={};
export const observationCues:{facet:string;gist:string;cue:{'zh-CN':string;en:string}}[]=[];
function register(facet:string,part:Pick<typeof preview,'gist'|'abstract'|'cue'>,priority:number,tags:string[]=[]):Meaning {
  const {gist,abstract,cue}=part;
  observationCues.push({facet,gist,cue:{'zh-CN':cue,en:en[cue as keyof typeof en]}});
  return {topic:'boundary',depth:0,clauses:[{facet,gist,abstract,priority,tags,epistemic:'observed'}]};
}
sources.observation_preview=sources['decision:unknown_defense:preview:certain']=register('observation_preview',preview,5,['film_jump']);
sources['decision:defense_preview:stop_preview:certain']=register('observation_stop',preview.stop,2);
for(const [result,part] of Object.entries(study)){
  sources['decision:unknown_defense:study_unknown:'+result]=sources['decision:defense_preview:study_more:'+result]=
    register('observation_'+result,part,5,['film_jump']);
}
for(const [key,part] of Object.entries(day.results)){
  const id='film_compare_'+key;
  sources[id]=register(id,part,5);
}
function compareChoice(key:keyof typeof day.results):Choice{
  const part=day.results[key],id='film_compare_'+key;
  return {id:'structure_compare',text:day.compare.choice,hint:day.compare.hint,requiresTag:'film_jump',
    outcome:{text:part.result,next:'days_echo',inject:[{id,text:part.nearby,weight:3,tags:[],confidence:'HIGH',
      sourceLabel:day.compare.source,meaning:sources[id]}]}};
}
export function withObservation(base:Content):Content {
  const semantic=base.semantic!;
  return {...base,semantic:{...semantic,sources:{...semantic.sources,...sources}},
    nodes:base.nodes.map(n=>n.id!=='days_structure'?n:{...n,text:day.body,choices:[...n.choices,compareChoice('jump')]})};
}
// Resolve the one slot before community and W02 routing. Re-evaluate after each recall or drop.
export function observationRoutes(content:Content,state:State):Content{
  if(state.instance.nodeId!=='days_structure')return content;
  const key=comparison(state);
  if(key==='jump')return content;
  return {...content,nodes:content.nodes.map(n=>n.id!=='days_structure'?n:{...n,
    choices:n.choices.map(c=>c.id==='structure_compare'?compareChoice(key):c)})};
}
