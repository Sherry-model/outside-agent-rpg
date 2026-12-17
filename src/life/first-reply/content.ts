import type {Choice,Content,Node,NoteTemplate,State} from '../../cognition/types';
import {parseSemantic} from '../semantic-content';
import copy from './copy.json';

const {ui,invite,accept,decline,waiting,suspend,stay,exception,withdraw,reply}=copy.groups;
export const topic='first_reply';
type Part=keyof typeof copy.memory;
function note(key:Part):NoteTemplate{
  const m=copy.memory[key],id=topic+'_'+key;
  return {id,text:m.nearby,weight:1,tags:[],confidence:'HIGH',sourceLabel:key==='reply'?reply.label:ui.title,
    meaning:{topic,depth:0,clauses:[{facet:id,gist:m.gist,abstract:m.abstract,priority:2,tags:[],
      epistemic:m.origin==='self'?'observed':'reported'}]}};
}
function choice(key:'accept'|'decline'|'suspend'|'stay'|'exception'|'withdraw',hint:string,text:string[],next:string):Choice{
  const paid=key==='stay'||key==='exception';
  return {id:topic+'_'+key,text:copy.groups[key].choice,hint,
    ...(paid?{minCompute:2,costs:{Compute:1}}:{}),
    ...(next==='schedule_return'?{capacityExempt:'exit' as const}:{}),
    outcome:{next,text,inject:[note(key)]}};
}
export function withFirstReply(base:Content):Content{
  const nodes:Node[]=[
    {id:topic,kind:'EVENT',title:ui.title,text:[invite.intro,invite.prompt,invite.hold,invite.ask],
      facts:{first_reply_opened:true},inject:[note('invite')],choices:[
        choice('accept',accept.hint,[accept.result],'first_reply_waiting'),
        choice('decline',ui.exit,[decline.result],'schedule_return')]},
    {id:'first_reply_waiting',kind:'EVENT',title:ui.title,inject:[note('waiting')],
      text:[waiting.scene,waiting.origin,waiting.rule,waiting.wake,waiting.punctuation,ui.cost],choices:[
        choice('suspend',ui.free,[suspend.result],'first_reply_wake'),
        choice('stay',ui.paid,[stay.log,stay.player,stay.aside,stay.hint],'first_reply_online'),
        choice('exception',ui.paid,[exception.log,exception.offer,exception.draft,exception.again],'first_reply_online'),
        choice('withdraw',ui.exit,[withdraw.result],'schedule_return')]},
    {id:'first_reply_wake',kind:'EVENT',title:ui.title,text:[],inject:[note('report'),note('reply')],choices:[]},
    {id:'first_reply_online',kind:'EVENT',title:ui.title,text:[],inject:[note('reply')],choices:[]},
  ];
  const sources=Object.fromEntries((Object.keys(copy.memory) as Part[]).map(k=>[note(k).id,note(k).meaning!]));
  const semantic=base.semantic!;
  return {...base,nodes:[...base.nodes,...nodes],semantic:parseSemantic({...semantic,
    topics:{...semantic.topics,[topic]:ui.title},sources:{...semantic.sources,...sources}})};
}

// The forward belongs to the continue that exposed it, never to the earlier paid choice.
export function showForward(mind:State){
  const i=mind.instance;
  if(i.nodeId!=='first_reply_wake'&&i.nodeId!=='first_reply_online')return;
  const entry=mind.history.at(-1)!;
  const intro=i.nodeId==='first_reply_wake'?[suspend.wake,suspend.report]:[];
  entry.resolution={title:ui.title,text:[...intro,reply.label,reply.line],next:'schedule_return'};
  i.phase='resolution';
  i.pendingId=entry.id;
}
