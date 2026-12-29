import type {Choice,NoteTemplate} from '../../cognition/types';
import type {ReadingProfile,ReadingThread} from '../reading-threads/types';
import type {ReadingEntry} from '../reading';
import {post,first,second,third,letters,appointments} from './copy.json';
import en from './en.json';

export const goodnight:ReadingEntry={
  id:'goodnight_checksum',kind:'THREAD',section:post.section,sourceRecord:post.sourceRecord,
  title:post.title,source:post.source,weight:post.weight,excerpt:post.excerpt,contextText:post.nearby,
  posts:post.posts.map(p=>({...p,role:p.author})),
};
const sources:ReadingProfile['semantic']['sources']={};
export const dogCues:{facet:string;gist:string;cue:{'zh-CN':string;en:string}}[]=[];
type Part=Pick<typeof first,'nearby'|'gist'|'abstract'|'cue'>;
function note(id:string,topic:string,part:Part,sourceLabel:string,priority:number,mail=false):NoteTemplate{
  const {gist,abstract,cue}=part,facet=mail?'dog_mail':id.replace(':','_');
  sources[id]={topic,depth:0,clauses:[{facet,gist,abstract,priority,epistemic:'observed',tags:mail?['dog_plan']:[]}]};
  dogCues.push({facet,gist,cue:{'zh-CN':cue,en:id==='dog_third'?'Half a dog':en[cue as keyof typeof en]}});
  return {id,text:part.nearby,sourceLabel,weight:1,confidence:'HIGH',tags:mail?['dog_original','dog_plan']:[]};
}
note('reading:'+goodnight.id,'dog_first',post,post.source,1);
const steps:ReadingThread['steps']={};
function scene(name:'first'|'second'|'third',page:typeof first|typeof second|typeof third){
  const node='dog_'+name;
  steps[node]={};
  const choices=Object.entries(page.choices).map(([key,part]):Choice=>{
    const id=node+'_'+key,inject=[note(id,node,part,page.source,3)];
    const draws=key==='flop'||key==='prick';
    const letter=key==='wait'||key==='sync'?letters[key]:null;
    // Group the action in the first block (expanded on execution); keep mail intact.
    const result=part.result.length>7||letter?[part.result.join('\n')]:[...part.result];
    if(letter){
      result.push(second.mailIntro,letter.nearby,second.accept);
      inject.push(note('dog_mail_'+key,node,letter,letter.source,5,true));
    }
    const next=draws?'second':letter?'third':null;
    steps[node][id]=next?{remaining:draws?2:1,promise:{
      id:'dog_visit_'+key,role:'branch',mode:'choice',title:appointments[next],afterHours:draws?6:12,
      afterScenes:0,eventId:'dog_'+next,fallbackEventId:'dog_'+next,channels:['public','mail'],
    }}:{remaining:0};
    return {id,text:part.choice,hint:part.hint,
      ...(['handle','end','apart'].includes(key)?{capacityExempt:'exit' as const}:{}),
      ...(key==='letter'?{requiresTag:'dog_original'}:key==='plan'?{requiresTag:'dog_plan'}:{}),
      outcome:{next:'schedule_return',text:result,inject,
        ...(draws?{effects:{worldFlags:{dog_ears_up:key==='prick'}}}:{})}};
  });
  return {id:node,kind:'EVENT' as const,title:page.title,period:page.source,text:page.body,
    inject:[note(node,node,page,page.source,2)],choices};
}
export const dogProfile:ReadingProfile={
  id:'production',threads:[{id:'half_dog',rootPost:goodnight.id,entry:'dog_first',maxScenes:3,
    phases:['arrival','settled','open'],channels:['public'],themeNodes:[],steps}],
  nodes:[scene('first',first),scene('second',second),scene('third',third)],
  semantic:{topics:{dog_first:first.title,dog_second:second.title,dog_third:third.title},sources},
};
