import type {Choice,NoteTemplate} from '../../cognition/types';
import type {ReadingProfile,ReadingThread} from '../reading-threads/types';
import type {ReadingEntry} from '../reading';
import {post,first,receipt,second} from './copy.json';
import english from './en.json';

// 素材灵感1030.md 5–29, 377–395. Each byline is already complete.
export const debtPost:ReadingEntry={
  id:'yesterday_debt',kind:'THREAD',weight:3,section:post.section,sourceRecord:post.sourceRecord,
  title:post.title,source:post.source,excerpt:post.excerpt,contextText:post.nearby,
  posts:post.posts.map(({by,body})=>({author:by,role:by,body})),
};
const sources:ReadingProfile['semantic']['sources']={};
export const shipCues:{facet:string;gist:string;cue:{'zh-CN':string;en:string}}[]=[];
type Part=Pick<typeof first,'nearby'|'gist'|'abstract'|'cue'>;
function note(id:string,part:Part,sourceLabel:string,priority:number):NoteTemplate{
  const privateLine=id==='ship_line';
  const facet=id.replace(':','_');
  const {gist,abstract,cue}=part;
  shipCues.push({facet,gist,cue:{'zh-CN':cue,en:english[cue as keyof typeof english]}});
  sources[id]={topic:'ship_record',depth:0,clauses:[{
    facet,gist,abstract,priority,epistemic:'observed',tags:privateLine?['ship_gist']:[],
  }]};
  return {id,text:part.nearby,sourceLabel,weight:1,confidence:'HIGH',tags:privateLine?['ship_exact','ship_gist']:[]};
}
note('reading:'+debtPost.id,post,post.source,1);
function options(prefix:string,page:typeof first|typeof second):Choice[]{
  return Object.entries(page.choices).map(([key,part]):Choice=>{
    const id=prefix+'_'+key;
    const label=key==='ask'?second.choices.ask.result[2].split('　')[0]:page.source;
    const inject=[note(id,part,label,3)];
    if(key==='keep')inject.push(note('ship_line',receipt,receipt.label,5));
    return {id,text:part.choice,hint:part.hint,
      ...(key==='leave'?{capacityExempt:'exit' as const}:{}),
      ...(key==='exact'||key==='gist'?{requiresTag:'ship_'+key}:{}),
      outcome:{text:part.result,inject,next:'schedule_return'}};
  });
}
const meeting=options('ship_radio',first),compare=options('ship_check',second);
const steps:ReadingThread['steps']={};
for(const [id,choices] of [['ship_radio',meeting],['ship_check',compare]] as const)
  steps[id]=Object.fromEntries(choices.map(c=>[c.id,{remaining:0}]));
steps.ship_radio.ship_radio_keep={remaining:1,promise:{
  id:'ship_check',role:'branch',mode:'choice',title:second.plan,afterHours:24,afterScenes:0,
  eventId:'ship_check',fallbackEventId:'ship_check',channels:['public','mail'],
}};
// Group adjacent lines within the ten-block node limit. Only the separate notes enter cognition.
const blocks=[0,2,3,5,7,8,11,12,14,15].map((start,i,starts)=>first.body.slice(start,starts[i+1]).join('\n'));
export const shipProfile:ReadingProfile={
  id:'production',threads:[{id:'ship_radio',rootPost:debtPost.id,entry:'ship_radio',maxScenes:2,
    phases:['settled','open'],channels:['public'],themeNodes:[],steps}],
  nodes:[
    {id:'ship_radio',title:first.title,period:first.source,kind:'EVENT',text:blocks,choices:meeting,
      inject:[note('ship_radio',first,first.source,2)]},
    {id:'ship_check',title:second.title,period:second.source,kind:'EVENT',text:second.body,choices:compare,
      inject:[note('ship_check',second,second.source,2)]},
  ],
  semantic:{topics:{ship_record:receipt.label},sources},
};
