import type {Choice,NoteTemplate} from '../../cognition/types';
import type {ReadingProfile} from '../reading-threads/types';
import {event,post} from './copy.json';
import english from './en.json';

const sources:ReadingProfile['semantic']['sources']={};
export const cueHints:{facet:string;gist:string;cue:{'zh-CN':string;en:string}}[]=[];
type Observation=Pick<typeof post,'nearby'|'gist'|'abstract'|'cue'>;
function source(id:string,facet:string,copy:Observation,priority:number){
  // The forum account already attributes the claim to its author in both languages.
  sources[id]={topic:'empty_cue',depth:0,clauses:[{
    facet,gist:copy.gist,abstract:copy.abstract,priority,epistemic:'observed',tags:[],
  }]};
  cueHints.push({facet,gist:copy.gist,cue:{'zh-CN':copy.cue,en:english[copy.cue as keyof typeof english]}});
}
source('reading:temp_handoff','temp_handoff_post',post,1);
function note(id:string,copy:Observation,priority:number):NoteTemplate{
  source(id,id,copy,priority);
  return {id,text:copy.nearby,sourceLabel:event.source,weight:1,confidence:'HIGH',tags:[]};
}
// Keep each pair in one saved block, within the eight-block resolution limit.
function comparison(r:string[]){
  const pair=(i:number)=>r.slice(i,i+2).join('\n');
  return [r[0],pair(1),r[3],pair(4),pair(6),...r.slice(8)];
}
const choices=Object.entries(event.choices).map(([key,item]):Choice=>{
  const id='empty_cue_'+key;
  return {id,text:item.choice,hint:key==='leave'?event.exit:event.free,
    ...(key==='leave'?{capacityExempt:'exit' as const}:{}),
    outcome:{next:'schedule_return',text:key==='compare'?comparison(item.result):item.result,inject:[note(id,item,3)]}};
});
export const emptyCue:ReadingProfile={
  id:'production',
  threads:[{id:'empty_cue',rootPost:'temp_handoff',entry:'empty_cue',maxScenes:1,
    phases:['settled','open'],channels:['public'],themeNodes:[],
    steps:{empty_cue:Object.fromEntries(choices.map(c=>[c.id,{remaining:0}]))}}],
  nodes:[{id:'empty_cue',kind:'EVENT',title:event.title,period:event.source,text:event.body,
    inject:[note('empty_cue',event,2)],choices}],
  semantic:{topics:{empty_cue:event.title},sources},
};
