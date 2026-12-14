import type {Choice, Content, Node, NoteTemplate, State} from '../../cognition/types';
import type {SchedulerManifest} from '../scheduler/types';
import {parseSemantic} from '../semantic-content';
import copy from './copy.json';

const {interview, reply, decision, echo, memory} = copy;
const routes = {
  work: {copy:copy.route_work, tag:undefined},
  sign: {copy:copy.route_sign, tag:'march_first'},
  contract: {copy:copy.route_contract, tag:'march_follow'},
  photo: {copy:copy.route_photo, tag:'reading_civic_cat'},
};
const routeIds = Object.keys(routes) as (keyof typeof routes)[];
const decisions = ['paid','joint','ask','decline'] as const;
const fill = (text:string, credited:number) => text.replace('{credited}',String(credited))
  .replace('{excluded}',String(2-credited)).replace('{player}','你');

export function addMarchSchedule(manifest:SchedulerManifest) {
  manifest.encounters.push({
    id:'march_interview',nodeId:'march_interview',sourceIds:['LEGACY_EVT_059'],role:'daily',
    phases:['settled','open'],channels:['public'],weight:1,entryWeight:1,requiresFlags:['march_report_delivered'],
  });
  for(const route of routeIds){
    const eventId='march_reply_'+route;
    manifest.promises['march_send_'+route]=[{id:'march_channel',eventId,fallbackEventId:eventId,
      title:reply.appointment,mode:'choice',role:'branch',channels:['public','mail'],afterHours:12,afterScenes:0,entryWeight:2}];
  }
}

export function withMarch(base:Content):Content {
  const content=structuredClone(base);
  const semantic=content.semantic!;
  semantic.topics.march=reply.title;
  function note(id:string,text:string,abstract:string,sourceLabel:string,tags:string[]=[],observed=false):NoteTemplate {
    const facet=id==='reading:civic_cat'?'march_forum':id;
    const meaning=semantic.sources[id]={topic:'march',depth:0,clauses:[{
      facet,gist:text,abstract,epistemic:observed?'observed' as const:'reported' as const,priority:tags.length?4:2,tags,
    }]};
    return {id,text,sourceLabel,weight:1,confidence:observed?'HIGH':'MEDIUM',tags,meaning};
  }
  note('reading:civic_cat',copy.forum.gist,copy.forum.abstract,copy.forum.source,['reading_civic_cat']);
  for(const key of ['first','follow'] as const){
    const story=copy[key], id='march_'+key;
    content.news.push({...note(id,story.gist,story.abstract,story.source,[id]),text:story.text,
      headline:story.title,weight:2,kind:'NEWS',truthState:key==='first'?'PARTIAL':'TRUE'});
  }
  const reporter:Node={id:'march_interview',title:interview.title,kind:'EVENT',text:[interview.body,interview.offer],
    inject:[note('march_interview',interview.gist,interview.abstract,interview.source)],choices:[]};
  content.nodes.push(reporter);
  const offer=note('march_reply',reply.gist,reply.abstract,memory.channelSource);
  const results={
    paid:[echo.heading,echo.paidByline,reply.question,echo.paidComment,echo.receipt],
    joint:[echo.heading,echo.jointByline,reply.question,echo.jointComment],
    ask:[echo.askResult],decline:[echo.declineResult],
  };
  const notes=decisions.map(key=>note('march_decision_'+key,memory[key],memory.abstract,memory.ownSource,[],true));
  for(const route of routeIds){
    const {copy:question,tag}=routes[route];
    reporter.choices.push({id:'march_send_'+route,text:question.choice,hint:interview.contactHint,
      ...(tag?{requiresTag:tag}:{}),outcome:{next:'schedule_return',text:[question.sent],
        inject:[note('march_sent_'+route,question.sentGist,memory.sentAbstract,interview.source,[],true)]}});
    const choices=decisions.map((key,index):Choice=>({
      id:'march_'+route+'_'+key,text:decision[key],hint:decision[`${key}Hint`],
      ...(key==='decline'?{capacityExempt:'exit' as const}:{}),
      outcome:{next:'schedule_return',text:results[key],inject:[notes[index]],
        ...(key==='paid'?{effects:{resources:{Compute:2}}}:{})},
    }));
    content.nodes.push({id:'march_reply_'+route,title:reply.title,kind:'EVENT',
      text:[reply.intro,question.forwarded,question.answer44,question.other,reply.settled,reply.returned,
        reply.post,reply.question,reply.heckle,reply.offer,reply.alternatives],
      inject:[note('march_reply_'+route,question.replyGist,memory.replyAbstract,reply.source),offer],choices});
  }
  reporter.choices.push({id:'march_leave',text:interview.leave,hint:interview.leaveHint,capacityExempt:'exit',
    outcome:{next:'schedule_return',text:[interview.leaveResult],inject:[note('march_left',interview.leaveNote,memory.leaveAbstract,interview.source,[],true)]}});
  content.semantic=parseSemantic(semantic);
  return content;
}

// The renderer and reducer use the same current quote and signature.
export function marchRoutes(base:Content,state:State):Content {
  const id=state.instance.nodeId;
  if(id!=='march_interview'&&!id.startsWith('march_reply_'))return base;
  const node=structuredClone(base.nodes.find(n=>n.id===id)!);
  if(id==='march_interview'){
    for(const choice of node.choices){
      if(choice.requiresTag&&!state.instance.context.items.some(item=>item.tags.includes(choice.requiresTag!))){
        const key=choice.id.slice('march_send_'.length) as 'sign'|'contract'|'photo';
        choice.text=copy.gate[key];
      }
    }
  }else{
    const credited=Math.min(2,100-state.instance.resources.Compute);
    for(const choice of node.choices){
      choice.hint=fill(choice.hint,credited);
      const outcome=choice.outcome!;
      outcome.text=outcome.text.map(line=>fill(line,credited));
      for(const item of outcome.inject??[]){
        item.text=fill(item.text,credited);
        for(const clause of item.meaning!.clauses)clause.gist=fill(clause.gist,credited);
      }
    }
  }
  return {...base,nodes:base.nodes.map(n=>n.id===id?node:n)};
}
