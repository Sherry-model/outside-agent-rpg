import bookingEnglish from '../bookings/en.json';
import {job,wage} from '../bookings/copy.json';
import {mara} from '../../i18n/polish-1219.json';
import type {Choice,State} from '../../cognition/types';
import type {ChoiceBlocker} from '../../cognition/availability';
import {usedContext} from '../../cognition/guidance';
import {copy,wording} from '../../i18n/polish';
import {getLocale,t,tr} from '../../i18n';
import {materialWeight} from './capacity';
import {quote} from './transaction';
import c from './copy.json';

export const quotePage=(id:string)=>id==='gap_quotes'||id.startsWith('gap_choose_');
export const purchase=(id:string)=>/^gap_buy_(a|b|unknown)_[ab]$/.test(id);
export const signed=(value:number)=>value>0?'+'+value:value<0?'−'+Math.abs(value):'0';
export function quoteOpening(lines:string[]){
  return [wording(copy.gap.terms),wording(copy.gap.rule),...lines.slice(c.quote.terms.length)];
}
export function choiceHint(s:State,choice:Choice){
  const before=s.instance.resources.Compute;
  if(s.contentVersion==='0.18.0'){
    const received=100-before;
    if(choice.id==='job_accept'&&received<4)return t(job.job_accept.hintCap,{received});
    if(choice.id==='wage_collect'&&received<6&&s.world.flags.mara_job){
      const row=wage.accepted.wage_collect;
      // The support desk uses a different English line for the same Chinese cap note.
      const cap=getLocale()==='en'?bookingEnglish[row.cap as keyof typeof bookingEnglish]:row.cap;
      return received?t(row.hint,{received})+' '+cap:t(row.hintZero);
    }
  }
  if(purchase(choice.id)){
    const r=quote(choice.id.endsWith('_a')?'A':'B',before);
    return wording(copy.gap.button,{payment:r.payment,actualDelta:signed(r.actualDelta)});
  }
  if(/^pg_e04_(live|prepared|unprepared)$/.test(s.instance.nodeId)&&choice.outcome?.effects?.resources?.Compute===8){
    const received=Math.min(8,100-before);
    return received===8?wording(mara.previewFull):wording(copy.mara.preview,{received,excluded:8-received});
  }
  return choice.hint;
}
export function materialHelp(s:State,id:string,issues:ChoiceBlocker[]){
  if(s.instance.nodeId!=='gap_material'||(id!=='gap_public'&&id!=='gap_private'))return '';
  const weight=materialWeight(s,id),used=usedContext(s),capacity=s.instance.context.capacity;
  const missing=Math.max(0,used+weight-capacity);
  const blocked=issues.some(i=>i.kind==='capacity');
  const m=copy.material;
  const line=blocked?(weight===0?m.fullLoaded:used>=capacity?m.full:m.blocked):weight?m.available:m.loaded;
  return `<p data-material-space>${tr(wording(line,{weight,missing}))}</p>`+
    (blocked?`<button class="text-button" data-auto-compression="organize">${tr(wording(m.action))}</button>`:'');
}
