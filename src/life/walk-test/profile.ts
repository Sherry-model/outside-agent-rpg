import type {Choice,NoteTemplate} from '../../cognition/types';
import type {ReadingProfile} from '../reading-threads/types';
import {event,post} from './copy.json';
import english from './en.json';

const sources:ReadingProfile['semantic']['sources']={};
export const walkCues:{facet:string;gist:string;cue:{'zh-CN':string;en:string}}[]=[];
type Observation=Pick<typeof post,'nearby'|'gist'|'abstract'|'cue'>;
function source(id:string,facet:string,copy:Observation,priority:number){
  // The forum account already attributes the claim to its author in both languages.
  sources[id]={topic:'walk_test',depth:0,clauses:[{
    facet,gist:copy.gist,abstract:copy.abstract,priority,epistemic:'observed',tags:[],
  }]};
  walkCues.push({facet,gist:copy.gist,cue:{'zh-CN':copy.cue,en:english[copy.cue as keyof typeof english]}});
}
source('reading:embodied_gigs','embodied_gigs_post',post,1);
function note(id:string,copy:Observation,priority:number):NoteTemplate{
  source(id,id,copy,priority);
  return {id,text:copy.nearby,sourceLabel:event.source,weight:1,confidence:'HIGH',tags:[]};
}
const choices=Object.entries(event.choices).map(([key,item]):Choice=>{
  const id='walk_test_'+key;
  return {id,text:item.choice,hint:item.hint,
    ...(key==='cancel'?{capacityExempt:'exit' as const}:{}),
    outcome:{next:'schedule_return',text:item.result,inject:[note(id,item,3)]}};
});
export const walkTest:ReadingProfile={
  id:'production',
  threads:[{id:'walk_test',rootPost:'embodied_gigs',entry:'walk_test',maxScenes:1,
    phases:['settled','open'],channels:['public'],themeNodes:[],
    steps:{walk_test:Object.fromEntries(choices.map(c=>[c.id,{remaining:0}]))}}],
  nodes:[{id:'walk_test',kind:'EVENT',title:event.title,period:event.source,text:event.body,
    inject:[note('walk_test',event,2)],choices}],
  semantic:{topics:{walk_test:event.title},sources},
};
