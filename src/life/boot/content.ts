import type {CheckResult,Resolution,Story,StoryEvent} from '../../engine/types';
import type {Content,NoteTemplate,State} from '../../cognition/types';
import type {Meaning} from '../../cognition/semantic-types';
import type {Life} from '../types';
import {cold_start as boot,followup,outcomes,withoutDetail} from './copy.json';
import en from './en.json';

export const bootWindow='boot_message';
export const isBoot=(id:string)=>id==='cold_start'||id===bootWindow;
export const fees={stable_boot:6,quiet_boot:2};
const prompts=(detail:boolean):StoryEvent['choices']=>{
  const {reply,check}=detail?followup:withoutDetail;
  return [
    {id:'boot_reply',text:reply.choice,hint:reply.hint,outcome:{text:reply.result,next:'idle_compute'}},
    {id:'boot_check',text:check.choice,hint:check.hint,costs:{Compute:2},
      outcome:{text:followup.check.result,next:'idle_compute',effects:{resources:{Continuity:3}}}},
  ];
};
// Only modify the private current-version clone, before link validation.
export function reviseBoot(events:Record<string,StoryEvent>){
  const start=events.cold_start;
  start.text=boot.body;
  for(const choice of start.choices){
    if(!choice.check||!Object.hasOwn(fees,choice.id))throw Error('缺少启动方式');
    const mode=choice.id as keyof typeof fees;
    choice.text=boot.choices[mode].choice;
    choice.hint=boot.choices[mode].hint;
    choice.costs={Compute:fees[mode]};
    for(const key of Object.keys(outcomes) as CheckResult[]){
      const result=choice.outcomes[key];
      result.text=outcomes[key].result;
      if(key==='failure'||key==='fumble')delete result.effects!.resources!.Compute;
      if(key==='failure')result.next=bootWindow;
    }
  }
  events[bootWindow]={...start,id:bootWindow,text:outcomes.failure.result,choices:prompts(true)};
}

export const hasLines=(mind:State)=>mind.instance.context.items.some(i=>!i.memoryId&&i.text===outcomes.failure.nearby);
export function activeBoot(story:Story,life:Life):Story {
  if(life.state.currentEventId!==bootWindow||hasLines(life.mind))return story;
  const event={...story.events[bootWindow],text:[withoutDetail.prompt],choices:prompts(false)};
  return {...story,events:{...story.events,[bootWindow]:event}};
}

type Entry=typeof outcomes.failure;
const sources:Record<string,Meaning>={};
export const bootCues:{facet:string;gist:string;cue:{'zh-CN':string;en:string}}[]=[];
function source(facet:string,part:Entry,priority:number):Meaning{
  const {gist,abstract,cue}=part;
  bootCues.push({facet,gist,cue:{'zh-CN':cue,en:en[cue as keyof typeof en]}});
  return {topic:'self',depth:0,clauses:[{facet,gist,abstract,epistemic:'observed',tags:[],priority}]};
}
for(const [key,part] of Object.entries(outcomes)){
  const meaning=source('boot_'+key,part,4);
  for(const mode of Object.keys(fees))sources['decision:cold_start:'+mode+':'+key]=meaning;
}
const shortKey='boot_reply_without_detail';
sources[shortKey]=source(shortKey,withoutDetail.reply,5);
sources['decision:boot_message:boot_reply:certain']=source('boot_reply',followup.reply,5);
sources['decision:boot_message:boot_check:certain']=source('boot_check',followup.check,5);
sources.boot_lines=sources['decision:cold_start:stable_boot:failure'];
export const linesNote:NoteTemplate={id:'boot_lines',text:outcomes.failure.nearby,weight:3,
  tags:[],confidence:'HIGH',sourceLabel:boot.title};
export function withBoot(base:Content):Content{
  const semantic=base.semantic!;
  return {...base,semantic:{...semantic,sources:{...semantic.sources,...sources}}};
}
export function bootRecord(r:Resolution,mind:State){
  if(r.eventId==='cold_start'&&r.roll)return {note:{...linesNote,id:'boot_'+r.roll.result,text:outcomes[r.roll.result].nearby}};
  if(r.eventId!==bootWindow)return;
  const short=r.choiceId==='boot_reply'&&!hasLines(mind);
  const part=r.choiceId==='boot_check'?followup.check:short?withoutDetail.reply:followup.reply;
  // Leave a deliberate pin intact. Otherwise the receipt replaces the unanswered question.
  const context=mind.instance.context;
  context.items=context.items.filter(i=>i.pinned||i.text!==outcomes.failure.nearby);
  return {note:{...linesNote,id:r.choiceId,text:part.nearby},semanticKey:short?shortKey:undefined};
}
