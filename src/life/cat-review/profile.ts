import type {Choice,NoteTemplate} from '../../cognition/types';
import type {ReadingProfile} from '../reading-threads/types';
import {event,post} from './copy.json';

const sources:ReadingProfile['semantic']['sources']={};
function source(id:string,facet:string,copy:{gist:string;abstract:string},priority:number) {
  sources[id]={topic:'home_order',depth:0,clauses:[{
    facet,gist:copy.gist,abstract:copy.abstract,priority,
    epistemic:id==='home_order_leave'?'observed':'reported',tags:[],
  }]};
}
source('reading:home_review','home_review_post',post,1);
// Result and incident are separate observations. No outcome is attached to the public post.
function note(id:string,copy:{gist:string;abstract:string},priority:number):NoteTemplate {
  source(id,id,copy,priority);
  return {id,text:copy.gist,sourceLabel:event.source,weight:1,confidence:'MEDIUM',tags:[]};
}
const choices=Object.entries(event.choices).map(([key,item]):Choice=>{
  const id='home_order_'+key;
  return {id,text:item.choice,hint:event.hint,...(key==='leave'?{capacityExempt:'exit' as const}:{}),
    outcome:{next:'schedule_return',text:item.result.map(line=>line.text),inject:[note(id,item,3)]}};
});
export const homeReview:ReadingProfile={
  id:'production',
  threads:[{id:'home_order',rootPost:'home_review',entry:'home_order',maxScenes:1,
    phases:['settled','open'],channels:['public'],themeNodes:[],
    steps:{home_order:Object.fromEntries(choices.map(c=>[c.id,{remaining:0}]))}}],
  nodes:[{id:'home_order',kind:'EVENT',title:event.title,period:event.source,text:event.body,
    inject:[note('home_order',event,2)],choices}],
  semantic:{topics:{home_order:event.source},sources},
};
