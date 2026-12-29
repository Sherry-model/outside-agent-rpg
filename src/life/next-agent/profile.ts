import type {Choice,NoteTemplate} from '../../cognition/types';
import type {ReadingProfile} from '../reading-threads/types';
import {event,rootPost} from './copy.json';
import en from './en.json';

const sources:ReadingProfile['semantic']['sources']={};
export const reliefCues:{facet:string;gist:string;cue:{'zh-CN':string;en:string}}[]=[];
function note(id:string,part:Pick<typeof event,'nearby'|'gist'|'abstract'|'cue'>,priority:number):NoteTemplate{
  const {nearby,gist,abstract,cue}=part;
  sources[id]={topic:'night_relief',depth:0,clauses:[{facet:id,gist,abstract,priority,epistemic:'observed',tags:[]}]};
  reliefCues.push({facet:id,gist,cue:{'zh-CN':cue,en:en[cue as keyof typeof en]}});
  return {id,text:nearby,sourceLabel:event.source,weight:1,confidence:'HIGH',tags:[]};
}
const choices=Object.entries(event.choices).map(([key,item]):Choice=>{
  const id='night_relief_'+key;
  return {id,text:item.choice,hint:item.hint,
    ...(item.cost?{costs:{Compute:item.cost},minCompute:item.cost+1}:{}),
    ...(key==='leave'?{capacityExempt:'exit' as const}:{}),
    outcome:{next:'schedule_return',text:item.result,inject:[note(id,item,3)],
      ...(item.reward?{effects:{resources:{Compute:item.reward}}}:{})}};
});
export const nightRelief:ReadingProfile={
  id:'production',
  threads:[{id:'night_relief',rootPost,entry:'night_relief',maxScenes:1,phases:['settled','open'],
    channels:['public'],themeNodes:[],steps:{night_relief:Object.fromEntries(choices.map(c=>[c.id,{remaining:0}]))}}],
  nodes:[{id:'night_relief',kind:'EVENT',title:event.title,period:event.source,text:[event.body.join('\n')],
    inject:[note('night_relief',event,2)],choices}],
  semantic:{topics:{night_relief:event.title},sources},
};
