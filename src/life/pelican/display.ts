import type {Choice,State} from '../../cognition/types';
import {getLocale,t,tr} from '../../i18n';
import {event,choices,comics,announcement as news,ui} from './copy.json';
import en from './en.json';
import {print} from './art';
import {exhibit} from './content';

const lines=(values:string[])=>values.map(line=>'<p>'+tr(line)+'</p>').join('');
const fold=(title:string,close:string,body:string)=>`<details class="bird-file">
  <summary><span>${tr(title)}</span><span>${tr(close)}</span></summary>${body}
  <button class="text-button" data-bird="choices">${tr(ui.choices)}</button></details>`;
function attachments(){
  const {first,second}=comics,{badge}=second;
  const [begin,end]=tr(news.comments.at(-1)!).split(tr(news.link));
  const notice=fold(ui.notice,ui.foldNotice,`<h3>${tr(news.title)}</h3>
    ${lines(news.comments.slice(0,-1))}
    <p>${begin}<button class="bird-guide" data-bird="guide">${tr(news.link)}</button>${end}</p>
    <details class="bird-error"><summary hidden></summary><strong>${tr(news.guide)}</strong>
    <button class="text-button" data-bird="back">${tr(ui.back)}</button></details>`);
  const captions=fold(ui.comics,ui.foldComics,`<h3>${tr(comics.heading)}</h3>
    ${lines([first.caption,...first.dialogue,first.end])}<hr><p>${tr(second.caption)}</p>
    <div class="bird-badge" role="img" aria-label="${tr(badge.alt)}"><del>${tr(badge.crossed)}</del> ${tr(badge.written)}</div>
    ${lines(second.dialogue)}`);
  return notice+captions;
}
export function handleBird(root:HTMLElement,action:string){
  const box=root.querySelector<HTMLDetailsElement>('.bird-error')!;
  if(action==='choices'){
    root.querySelectorAll<HTMLDetailsElement>('.bird-file,.bird-error').forEach(d=>d.open=false);
    root.querySelector<HTMLElement>('.choices .choice:not(:disabled)')?.focus();
    return;
  }
  box.open=action==='guide';
  root.querySelector<HTMLElement>(box.open?'[data-bird=back]':'[data-bird=guide]')?.focus();
}
export function birdOpening(){
  return `${lines(event.intro)}<figure class="bird-art"><strong>${tr(event.work)}</strong>
    ${print(tr(event.alt))}<figcaption>${tr(event.caption)}</figcaption></figure>
    <div class="bird-slips">${event.slips.map(([head,...rest])=>`<section><b>${tr(head)}</b>${lines(rest)}</section>`).join('')}</div>
    ${lines(event.curator)}<p>${tr(event.prompt)}</p>${attachments()}`;
}
export function birdHint(choice:Choice,balance:number){
  const fee=choice.outcome?.effects?.resources?.Compute??0,received=Math.min(100-balance,fee);
  const cap=getLocale()==='en'?en[ui.cap as keyof typeof en]:ui.cap;
  return [t(choice.hint),...(fee?[t(ui.pay,{fee,received})]:[]),...(received<fee?[cap]:[])].join(' ');
}
export function birdPayment(state:State){
  const entry=state.history.find(h=>h.id===state.instance.pendingId);
  if(entry?.command.type!=='choose'||entry.command.choiceId===exhibit+'_leave')return '';
  return t(ui.paid,{received:entry.changes.resources.Compute??0});
}
export function birdResult(state:State,fallback:string[]){
  const command=state.history.find(h=>h.id===state.instance.pendingId)?.command;
  if(command?.type!=='choose')return lines(fallback);
  const item=choices[command.choiceId.slice(exhibit.length+1) as keyof typeof choices];
  const body=item.body.map(line=>{
    if(line==='{plate}'&&'plate' in item)
      return `<figure class="bird-art">${print(tr(event.alt))}<figcaption class="bird-plate">${lines(item.plate)}</figcaption></figure>`;
    if(line==='{ring}'&&'plate' in item)
      return `<figure class="bird-art"><b>${tr(ui.group)}</b>${print(tr(item.circledAlt),true)}<figcaption>${tr(item.plate[0])}</figcaption></figure>`;
    if(line==='{ledger}'&&'ledger' in item)return '<section class="bird-plate">'+lines(item.ledger)+'</section>';
    return '<p>'+tr(line)+'</p>';
  }).join('');
  return body+(item.fee?'<p class="order-hint">'+birdPayment(state)+'</p>':'');
}
