import type {Choice,State} from '../../cognition/types';
import {escapeHtml as esc} from '../../cognition/help-ui';
import {getLocale,tr} from '../../i18n';
import {clipping as clip,event} from './copy.json';

const {ui}=event;
const local=(line:{zh:string;en:string})=>esc(getLocale()==='en'?line.en:line.zh);
const netLabel=(net:number)=>tr(ui.net,{net:net>0?'+'+net:net});
export function reliefOpening(lines:string[]){
  // Short replies have their own translations. Never register them as global keys.
  const replies=clip.replies.map(r=>`<li><b>${esc(r.author)}</b> ${local(r)}</li>`).join('');
  const news=`<aside class="relief-news"><div class="eyebrow">${esc(clip.source)} · ${local(clip.period)}</div>
    <h2>${local(clip.title)}</h2><p>${local(clip.lead)} ${local(clip.ticker)}</p>
    <strong>${local(clip.prices)}</strong><p>${local(clip.nickname)}</p>
    <details><summary><span>${local(clip.expand)}</span><span>${local(clip.collapse)}</span></summary><ol>${replies}</ol></details></aside>`;
  const body=lines.flatMap(line=>line.split('\n')).map((line,i)=>{
    if(i===7||i===8){
      const [role,message]=tr(line).split('　');
      return (i===7?'<div class="relief-windows">':'')+`<p><b>${role}</b>${message}</p>`+(i===8?'</div>':'');
    }
    return '<p>'+tr(line)+'</p>';
  }).join('');
  return news+body;
}
export function reliefQuote(c:Choice,balance:number){
  const cost=c.costs?.Compute??0,reward=c.outcome?.effects?.resources?.Compute??0;
  if(!reward)return tr(ui.noPay);
  if(balance<(c.minCompute??0))return tr(ui.logBlocked);
  const received=Math.min(reward,100-(balance-cost));
  const terms=tr(cost?ui.log:ui.standard,{received});
  const extra=[cost?netLabel(received-cost):'',received<reward?tr(ui.cap):''].filter(Boolean).join(' · ');
  return extra?terms+' '+extra:terms;
}
export function reliefChoice(c:Choice,balance:number){
  return `<small class="relief-ledger"><span><b>${tr(ui.player)}</b> ${reliefQuote(c,balance)}</span>
    <span><b>${tr(ui.agent)}</b> ${tr(c.hint)}</span></small>`;
}
export function reliefBlock(c:Choice,balance:number,used:number,capacity:number){
  if(c.capacityExempt==='exit')return '';
  const space=used+1-capacity,missing=(c.minCompute??0)-balance;
  const parts=[space>0?tr(ui.space,{space}):'',missing>0?tr(ui.short,{missing}):''].filter(Boolean);
  return parts.length?'<aside class="choice-help"><p>'+parts.join(' ')+'</p></aside>':'';
}
export function reliefReceipt(state:State){
  const entry=state.history.find(h=>h.id===state.instance.pendingId);
  if(entry?.command.type!=='choose')return '';
  const id=entry.command.choiceId;
  const part=id==='night_relief_standard'?event.choices.standard:id==='night_relief_log'?event.choices.log:null;
  if(!part)return '<p class="order-hint">'+tr(ui.noPay)+'</p>';
  const net=entry.changes.resources.Compute??0,received=net+part.cost;
  return '<p class="order-hint">'+[part.cost?tr(ui.cost):'',tr(ui.paid,{received}),part.cost?netLabel(net):'',
    received<part.reward?tr(ui.cap):''].filter(Boolean).join(' · ')+'</p>';
}
