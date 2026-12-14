import type {Choice,Content,Node,NoteTemplate} from '../../cognition/types';
import type {ReadingProfile} from '../reading-threads/types';
import type {SchedulerManifest} from '../scheduler/types';
import type {InitialAnswer,Plan} from './transaction';
import {offers} from './transaction';
import c from './copy.json';
import {gapRecruitment,gapSummary} from './posts';

type Label=keyof typeof c.choices;
const exit='schedule_return';
function action(id:string,label:Label,next:string,text:string|string[],note?:NoteTemplate):Choice {
  return {id:'gap_'+id.toLowerCase(),...c.choices[label],outcome:{next:next.toLowerCase(),text:Array.isArray(text)?text:[text],...(note?{inject:[note]}:{})}};
}
function leave(id:string,label:Label,text:string):Choice{
  return {...action(id,label,exit,text),capacityExempt:'exit'};
}
export const gapProfile:ReadingProfile={
  id:'production',threads:[{id:'gap_experiment',rootPost:gapRecruitment.id,entry:'gap_entry',maxScenes:1,
    phases:['settled','open'],channels:['public'],themeNodes:[],steps:{gap_entry:{
      gap_view:{remaining:0,continuous:'gap_quotes'},gap_decline:{remaining:0},
    }}}],
  nodes:[{id:'gap_entry',kind:'EVENT',title:c.entry.title,text:c.entry.body,choices:[
    action('view','view_quotes','gap_quotes',c.quote.heading),leave('decline','leave_before',c.entry.leave_result),
  ]}],semantic:{topics:{},sources:{}},
};
export const initialAnswers:InitialAnswer[]=['A','B','unknown'];
export const plans:Plan[]=['A','B'];
const afterAnswers=['A','B','unknown','no_reason','unanswered'] as const;
export function addGapSchedule(m:SchedulerManifest){
  for(const initial of initialAnswers)for(const plan of plans){
    const id=('gap_buy_'+initial+'_'+plan).toLowerCase();
    m.hoursByChoice[id]=1;
    m.promises[id]=[{id:'gap_return',role:'branch',eventId:'gap_mail',fallbackEventId:'gap_mail',
      title:c.notification.title,afterHours:48,afterScenes:0,mode:'choice',channels:['public','mail'],entryWeight:0}];
  }
}
export function withGap(base:Content):Content {
  const content=structuredClone(base),semantic=content.semantic!;
  function note(id:string,text:string,abstract:string,cue:string,sourceLabel:string):NoteTemplate {
    const facet=id.toLowerCase().replace(':','_');
    const experiment=id.startsWith('gap_initial_')||id.startsWith('gap_after_');
    const topic=experiment?'gap_experiment':facet;
    semantic.topics[topic]=experiment?c.quote.heading:cue;
    const priority=id.startsWith('gap_initial_')?3:id.startsWith('gap_after_')?1:2;
    const meaning=semantic.sources[id]={topic,depth:0,clauses:[{facet,gist:text,abstract,
      epistemic:id.startsWith('reading:')?'reported' as const:'observed' as const,priority,tags:[]}]};
    return {id,text,sourceLabel,weight:1,confidence:'HIGH',tags:[],meaning};
  }
  for(const [post,info] of [[gapRecruitment,c.recruitment],[gapSummary,c.public_summary]] as const)
    note('reading:'+post.id,info.gist,info.abstract,info.cue,post.source);
  for(const [id,cue] of [['gap_actual',c.transaction.cue],['gap_returned',c.returned.cue]])semantic.topics[id]=cue;
  function page(id:string,title:string,text:string[],choices:Choice[]) {
    const n:Node={id:id.toLowerCase(),kind:'EVENT',title,text,choices};content.nodes.push(n);
  }
  page('gap_quotes',c.quote.heading,[...c.quote.terms,c.quote.question],[
    ...initialAnswers.map(initial=>action('assess_'+initial,'assess_'+initial as Label,'gap_choose_'+initial,c.initial['receipt_'+initial as keyof typeof c.initial],
      note('gap_initial_'+initial,c.initial['note_'+initial as keyof typeof c.initial],c.initial.abstract,c.initial.cue,c.ui.source_labels.initial))),
    leave('exit_quotes','leave_before',c.entry.leave_result),
  ]);
  for(const initial of initialAnswers){
    page('gap_choose_'+initial,c.purchase.heading,[...c.quote.terms,c.initial['receipt_'+initial as keyof typeof c.initial]],[
      ...plans.map(plan=>{
        const choice=action('buy_'+initial+'_'+plan,'buy_'+plan as Label,'gap_after_'+initial+'_'+plan,c.transaction.followup_notice);
        choice.costs={Compute:offers[plan].payment};
        choice.outcome!.effects={resources:{Compute:offers[plan].packageReturn+offers[plan].completionPay}};
        return choice;
      }),leave('neither_'+initial,'buy_neither',c.purchase.neither_result),
    ]);
    for(const plan of plans){
      page('gap_after_'+initial+'_'+plan,c.reassessment[plan==='A'?'question_A':'question_B'],[c.transaction.followup_notice],
        afterAnswers.map(after=>{
          const label:Label=after==='A'?(initial==='A'?'after_A_keep':'after_A_now'):after==='unanswered'?'after_skip':after==='B'?'after_B':after==='unknown'?'after_unknown':'after_no_reason';
          const id='after_'+initial+'_'+plan+'_'+after;
          const response=c.reassessment['response_'+after as keyof typeof c.reassessment];
          const choice=action(id,label,exit,response,note('gap_'+id,c.reassessment_notes[after],c.reassessment_notes.abstract,c.reassessment_notes.cue,c.ui.source_labels.after));
          if(after==='unanswered')choice.capacityExempt='exit';
          return choice;
        }));
    }
  }
  page('gap_mail',c.notification.title,c.notification.body,[
    action('open','open_return','gap_material',c.ui.available),leave('later','later',c.notification.later_result),
  ]);
  page('gap_material',c.ui.record_heading,[c.ui.available],[
    action('public','read_summary','gap_public',c.public_summary.title),
    action('private','read_private','gap_private',c.returned.title),
    leave('close','leave_reading',c.ui.leave_view),
  ]);
  for(const [pageId,title] of [['gap_public',c.public_summary.title],['gap_private',c.returned.title]]){
    page(pageId,title,[pageId==='gap_private'?c.returned.preamble:c.public_summary.source],[
      {...action(pageId+'_back','open_return','gap_material',c.ui.available),capacityExempt:'exit'},
      leave(pageId+'_close','leave_reading',c.ui.leave_view),
    ]);
  }
  return content;
}
