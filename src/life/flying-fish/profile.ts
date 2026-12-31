import type {Choice,Node,NoteTemplate} from '../../cognition/types';
import type {ReadingProfile,ReadingThread} from '../reading-threads/types';
import {cards,first,second,rootPost,ui} from './copy.json';
import en from './en.json';

const sources:ReadingProfile['semantic']['sources']={};
export const fishCues:{facet:string;gist:string;cue:{'zh-CN':string;en:string}}[]=[];
type Part=Pick<typeof first,'nearby'|'gist'|'abstract'|'cue'>;
function note(id:string,part:Part,sourceLabel:string,priority:number):NoteTemplate{
  const {gist,abstract,cue}=part;
  const topic=id.startsWith('fish_first')?'fish_first':'fish_second';
  sources[id]={topic,depth:0,clauses:[{facet:id,gist,abstract,priority,epistemic:'observed',tags:[]}]};
  fishCues.push({facet:id,gist,cue:{'zh-CN':cue,en:en[cue as keyof typeof en]}});
  return {id,text:part.nearby,sourceLabel,weight:1,confidence:'HIGH',tags:[]};
}
const steps:ReadingThread['steps']={fish_first:{}};
const meeting=Object.entries(first.choices).map(([key,part]):Choice=>{
  const id='fish_first_'+key,visit='fish_'+key;
  const leave=key==='leave';
  steps.fish_first[id]=leave?{remaining:0}:{remaining:1,promise:{
    id:visit,role:'branch',mode:'choice',title:second.plan,afterHours:24,afterScenes:0,
    eventId:visit,fallbackEventId:visit,channels:['public','mail'],
  }};
  return {id,text:part.choice,hint:part.hint,...(leave?{capacityExempt:'exit' as const}:{}),
    outcome:{text:part.result,inject:[note(id,part,ui.firstSource,4)],next:'schedule_return'}};
});
const opening:Node={id:'fish_first',kind:'EVENT',title:first.title,period:first.source,
  text:[first.beforeCard.join('\n'),cards.first.nearby,first.afterCard.join('\n')],choices:meeting,
  inject:[note('fish_first',first,ui.firstSource,2),note('fish_first_card',cards.first,cards.first.source,5)]};

// The recording and the dated comment are distinct sources even when delivered together.
const scene=note('fish_second',second,ui.secondSource,2);
const card=note('fish_second_card',cards.second,cards.second.source,5);
const detail=note('fish_detail',second.detailMemory,ui.secondSource,4);
const arrow=note('fish_arrow',second.routes.today.action,ui.secondSource,4);
const watch=note('fish_watch',second.watch,ui.secondSource,3);
const leave=note('fish_leave',second.leave,ui.secondSource,3);
function replay(mode:keyof typeof second.routes):Node{
  const id='fish_'+mode,{after,action}=second.routes[mode],ask=mode==='ask',auto=mode==='auto';
  const choices:Choice[]=[
    {id:id+'_action',text:action.choice,hint:action.hint,outcome:{next:'schedule_return',
      text:mode==='today'?second.routes.today.action.result:[...(ask?[card.text]:[]),...second.detail],
      inject:mode==='today'?[arrow]:ask?[card,detail]:[detail]}},
    {id:id+'_watch',text:second.watch.choice,hint:second.watch.hint,
      outcome:{next:'schedule_return',text:second.watch.result,inject:[watch]}},
    {id:id+'_leave',text:second.leave.choice,hint:second.leave.hint,capacityExempt:'exit',
      outcome:{next:'schedule_return',text:second.leave.result,inject:[leave]}},
  ];
  steps[id]=Object.fromEntries(choices.map(c=>[c.id,{remaining:0}]));
  return {id,kind:'EVENT',title:second.title,period:second.source,choices,inject:auto?[scene,card]:[scene],
    text:[second.opening.join('\n'),...(auto?[card.text]:[]),second.takeDown.join('\n'),...after]};
}
export const fishProfile:ReadingProfile={
  id:'production',threads:[{id:'fish_first',rootPost,entry:'fish_first',maxScenes:2,
    phases:['settled','open'],channels:['public'],themeNodes:[],steps}],
  nodes:[opening,replay('auto'),replay('ask'),replay('today')],
  semantic:{topics:{fish_first:first.title,fish_second:second.title},sources},
};
