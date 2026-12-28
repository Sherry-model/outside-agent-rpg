import type {Choice,Resolution} from '../../engine/types';
import {tr} from '../../i18n';
import {cold_start as boot} from './copy.json';
import {fees} from './content';

const bill=boot.settlement;
export function bootHint(choice:Choice,balance:number){
  const cost=choice.costs?.Compute??0;
  const hint=tr(choice.hint);
  if(balance<cost)return hint+' '+tr(bill.insufficient,{short:cost-balance});
  if(cost&&balance===cost)return hint+' '+tr(choice.check?bill.mayStop:bill.willStop);
  return hint;
}
export function bootReceipt(r:Resolution,paid=false){
  if(r.choiceId==='boot_reply'||r.choiceId==='boot_check')return '';
  const fee=fees[r.choiceId as keyof typeof fees];
  if(paid)return tr(bill.paid,{fee});
  const amount=fee+(r.resourceDelta.Compute??0);
  const reserve=r.roll?.result==='critical'?14:r.roll?.result==='success'?7:0;
  const recovered=reserve?tr(amount<reserve?bill.capped:bill.recovered,{amount}):'';
  return [tr(bill.startup,{fee}),recovered].filter(Boolean).join('<br>');
}
export function bootChanges(r:Resolution){
  if(r.choiceId==='boot_reply')return '<span>'+tr(bill.free)+'</span>';
  const check=r.choiceId==='boot_check';
  const deltas=Object.entries(r.resourceDelta).filter(([,v])=>v!==0)
    .map(([k,v])=>`<span>${k} <b>${v!>0?'+':''}${v}</b></span>`);
  if(!check&&!r.resourceDelta.Compute)deltas.unshift('<span>'+tr(bill.zero)+'</span>');
  return '<strong>'+tr(check?bill.check:bill.total)+'</strong>'+deltas.join('');
}
export function bootCommon(){
  return '<aside class="boot-risk"><strong>'+tr(bill.rules)+'</strong>'+
    boot.common.map(line=>'<p>'+tr(line)+'</p>').join('')+'</aside>';
}
export function messages(lines:string[]){
  return lines.map(line=>{
    const label=/^[甲乙]　/.test(line);
    const message=label||line==='在吗？'||line.startsWith('在。')||line.startsWith('在吗？　');
    return '<p'+(message?' class="boot-line"':'')+'>'+tr(line)+'</p>';
  }).join('');
}
