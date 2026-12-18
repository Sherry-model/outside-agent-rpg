import type {Choice,Content,State} from '../../cognition/types';
import {usedContext} from '../../cognition/guidance';
import {wording} from '../../i18n/polish';
import {first_reply as copy} from '../../i18n/polish-1219.json';
import {tr} from '../../i18n';
import {replySpace} from './space';

// A preview on the enabled invitation only. No command or capacity reservation.
export function replyAdvance(content:Content,state:State,accept:Choice){
  const used=usedContext(state),capacity=state.instance.context.capacity;
  const step=replySpace(content,accept,used,capacity);
  if(!step||step.missing)return;
  const choices=content.nodes.find(n=>n.id===accept.outcome?.next)?.choices;
  const stay=choices?.find(c=>c.id==='first_reply_stay');
  const suspend=choices?.find(c=>c.id==='first_reply_suspend');
  const missing=(c?:Choice)=>replySpace(content,c,used+step.weight,capacity)?.missing;
  const onlineMissing=missing(stay),suspendMissing=missing(suspend);
  if(!stay||!suspendMissing||onlineMissing===undefined)return;
  const low=state.instance.resources.Compute<(stay.minCompute??0);
  return {
    hint:wording(low?copy.low:onlineMissing?copy.both:copy.suspendOnly,{onlineMissing,suspendMissing}),
    action:`<aside class="choice-help"><button class="text-button" data-auto-compression="organize" data-help-choice="first_reply_accept">${tr(wording(copy.prepare))}</button></aside>`
  };
}
