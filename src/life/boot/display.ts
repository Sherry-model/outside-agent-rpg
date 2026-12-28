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
export function bootReceipt(r:Resolution){
  if(r.choiceId==='boot_reply')return tr(bill.free);
  if(r.choiceId==='boot_check')return tr(bill.check);
  const fee=fees[r.choiceId as keyof typeof fees];
  const amount=fee+(r.resourceDelta.Compute??0);
  return tr(bill.startup,{fee})+(amount>0?' '+tr(bill.recovered,{amount}):'');
}
export function bootCommon(){
  return '<aside class="boot-risk">'+boot.common.map(line=>'<p>'+tr(line)+'</p>').join('')+'</aside>';
}
export function messages(lines:string[]){
  return lines.map(line=>{
    const label=/^[甲乙]　/.test(line);
    const message=label||line==='在吗？'||line.startsWith('在。')||line.startsWith('在吗？　');
    return '<p'+(message?' class="boot-line"':'')+'>'+tr(line)+'</p>';
  }).join('');
}
