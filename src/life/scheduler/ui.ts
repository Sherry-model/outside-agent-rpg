import {pushEntry} from '../push-cat/entry';
import {table} from '../../i18n/polish-1219.json';
import {wording,pendingTitle} from '../../i18n/polish';
import {ui as replyUI} from '../first-reply/space';
import {pending} from '../../cognition/engine';
import {gapButton} from '../decision-gap/ui';
import {catRecord} from '../big-cat/ui';
import {soupCards,soupGroups,type SoupCard} from '../frame-soup/content';
import {soupBlock,soupReason,hasTableNote,tableNoteBlock} from './integration';
import {transitionNotice,continuationLabel} from './presentation';
import {painterInvitation,newsNotice,painterDisplay} from '../painter-life/ui';
import {tr} from '../../i18n';
import {contextText} from '../../i18n/memory';
import {escapeHtml as esc} from '../../cognition/help-ui';
import type {Life,LifeCommand} from '../types';
import {allowedWaits,canWait,responseQueue,reportAvailable} from './integration';
import {jumpPreview} from './engine';
import type {Commitment} from './types';
export function reportButton(life:Life) {
  return reportAvailable(life)?`<button class="text-button" data-open-report>${tr('查看本地生成的夜报草稿')}</button>`:'';
}
export function tableFootnote(life:Life){
  if(life.contentVersion==='0.18.0'&&life.interlude==='unvisited'&&life.state.phase!=='ending')
    return `<p data-table-guide>${esc(wording(table.beforeDays))}</p>`;
  return soupTable(life);
}
export function afterSolution(life:Life){
  const schedule=life.schedule,active=schedule?.active;
  if(!schedule||active?.kind!=='soup'||life.mind.instance.nodeId!==active.id+'_chat'||
    life.mind.instance.phase!=='event'||!life.mind.world.flags[active.id+'_done'])return '';
  // Check eligibility on leaving, without promising that the next moment is free.
  if(!hasTableNote({...life,schedule:{...schedule,active:undefined}}))return '';
  return `<p data-note-guide>${esc(wording(table.afterSolution))}</p>`;
}
export function soupTable(life:Life):string {
  if(life.contentVersion!=='0.18.0'||life.interlude==='unvisited')return '';
  // Cards blocked by the same scene, capacity or reply share a single explanation.
  const notices=new Set<string>();
  const groups=soupGroups.map(group=>{
    const buttons=group.cards.map(card=>{
      const block=soupBlock(life,card);
      const finished=block?.key==='finished';
      if(block&&!finished){
        const view=block.releaseNeeded?'context':block.key==='in_progress'?'terminal':block.key==='due'?'life':undefined;
        const link=view?`<button class="text-button" data-view="${view}">${tr(view==='context'?'近处':view==='terminal'?'返回当前进程':'生活安排')}</button>`:'';
        notices.add(`<p>${esc(soupReason(block))} ${link}</p>`);
      }
      return `<button class="text-button" data-soup="${card}" ${block?'disabled':''}>${tr(soupCards[card].title)}${finished?`<small>${esc(soupReason(block))}</small>`:''}</button>`;
    });
    return `<div class="soup-pair"><h3>${tr(group.label)}</h3>${buttons.join('')}</div>`;
  });
  let note='';
  if(hasTableNote(life)){
    const block=tableNoteBlock(life);
    if(block?.key!=='scene'&&block?.key!=='result'){
      const reason=block?.key==='capacity'?tr(replyUI.load,{weight:1,missing:block.releaseNeeded!}):
        block?.key==='due'?tr(replyUI.due):block?esc(soupReason(block)):'';
      const organize=block?.releaseNeeded?` <button class="text-button" data-auto-compression="organize">${tr(replyUI.organize)}</button>`:'';
      note=`<aside class="context-card" data-table-note><h3>${tr(replyUI.note)}</h3><p>${tr(replyUI.entry)}</p><button class="text-button" data-first-reply ${block?'disabled':''}>${tr(replyUI.open)}</button>${reason?`<p>${reason}${organize}</p>`:''}</aside>`;
    }
  }
  return `<section class="soup-table"><h2>${tr('框架汤桌')}</h2>${groups.join('')}${[...notices].join('')}${note}</section>`;
}
export class SchedulePanel {
  hours=168;
  render(life:Life):string {
    const s=life.schedule;if(!s)return '';
    const {available,stop,releaseNeeded,ready}=responseQueue(life);
    const closed=stop==='closed';
    const waits=allowedWaits(life);if(!waits.includes(this.hours))this.hours=waits[0]??24;
    const plan=jumpPreview(s,this.hours);
    const pending=[...available,...s.commitments.filter(p=>p.status==='pending'&&!available.includes(p))];
    const waiting=(p:Commitment)=>tr('还需等待 {hours} 小时。',{hours:Math.max(0,p.dueHour-s.hour)});
    const respond=(p:Commitment,preview=false)=>{
      if(closed||p.mode==='summary')return '';
      const index=available.indexOf(p);
      let hint='',link='';
      if(index<0){
        if(preview)hint=waiting(p);
      }else if(index>0)hint=tr('请先处理排在前面的回应。');
      else if(stop){
        hint=tr(stop==='result'?'先读完当前结果。':'先结束当前场景，再回来回应。');
        link=`<button class="text-button" data-view="terminal">${tr('返回当前进程')}</button>`;
      }else if(releaseNeeded){
        hint=tr('回应前还需腾出 {releaseNeeded} 点 Context。',{releaseNeeded});
        link=`<button class="text-button" data-view="context">${tr('去近处')}</button>`;
      }
      const button=`<button class="text-button" data-schedule-respond="${esc(p.id)}" ${index===0&&ready?'':'disabled'}>${tr('处理这项回应')}</button>`;
      return button+(hint?`<p data-response-hint>${hint} ${link}</p>`:'');
    };
    const details=(p:Commitment)=>closed?'':`<p>${tr(p.mode==='summary'?'到期后会收到回执，无需选择。':p.mode==='missable'?'可以错过；跨过期限前会请你确认后果。':'这项需要你本人决定，不能被休眠跳过。')}</p><p>${available.includes(p)?tr('已到约定时间。'):waiting(p)}${p.deadlineHour!==undefined?' '+tr('距离回应期限 {hours} 小时。',{hours:Math.max(0,p.deadlineHour-s.hour)}):''}</p>${p.deferredHours?`<p>${tr('连续场景使回应延后了 {hours} 小时；窗口仍为你保留。',{hours:p.deferredHours})}</p>`:''}${respond(p)}`;
    const calendar=closed?'':`
      <h2>${tr('让日历往后走一点')}</h2><p>${tr('最初几天结束后，可以在收束前等待。新的偶遇不会随休眠时长成倍补发。')}</p>
      <div class="memory-filters">${waits.map(h=>`<button class="text-button" data-schedule-hours="${h}" aria-pressed="${h===this.hours}">${tr('等待 {hours} 小时',{hours:h})}</button>`).join('')}</div>
      ${plan.required.length?`<p>${tr('这次等待前，先处理以下必须本人回应的事项：')}</p>${plan.required.map(p=>`<p>${tr(pendingTitle(p))}</p>${respond(p,true)}`).join('')}`:''}
      ${plan.missable.map(p=>`<label class="context-card"><input type="checkbox" data-schedule-miss="${esc(p.id)}"> ${tr(pendingTitle(p))}：${tr(p.missedPreview!)}</label>`).join('')}
      ${plan.summaries.length?`<p>${plan.summaries.length===1?tr('期间有 1 项无需选择的回执会列在下方，不另弹窗。'):tr('期间 {count} 项无需选择的回执会合并列在下方，不逐条弹窗。',{count:plan.summaries.length})}</p>`:''}
      <button class="primary" data-schedule-wait ${canWait(life)&&!plan.required.length?'':'disabled'}>${tr('确认等待 {hours} 小时',{hours:this.hours})}</button>`;
    return `<section class="schedule-panel"><p class="eyebrow">LIFE CONTINUES</p><h1 id="event-title" tabindex="-1">${tr('生活安排')}</h1><p>${tr('记录经过 {hours} 小时。关闭页面不会推进世界。',{hours:s.hour})}</p>
      ${pushEntry(life)}
      <h2>${tr('尚未结束的往来')}</h2>${pending.map(p=>`<article class="context-card"><h3>${tr(pendingTitle(p))}</h3>${details(p)}</article>`).join('')||`<p>${tr('目前没有未完成的约定。')}</p>`}
      ${closed?`<p>${tr('本次记录已经收束，未完成事项保留在这里，不再推进。')}</p>`:''}
      ${gapButton(life)}${catRecord(life)}${newsNotice(life)}${painterInvitation(life)}${reportButton(life)}${soupTable(life)}
      ${calendar}
      <h2>${tr('已经送达的回执')}</h2>${s.receipts.map(r=>{
        const p=s.commitments.find(p=>p.id===r.id),item=life.mind.instance.context.items.find(i=>i.meaning?.clauses.some(c=>c.facet===p?.receiptSource));
        return `<article class="context-card"><h3>${tr(r.title)}</h3><p>${item?esc(contextText(item)):tr('回执已到达；正文不在近处。可回想仍保留其内容的摘要。')}</p></article>`;
      }).join('')||`<p>${tr('没有新的回执。')}</p>`}
      ${!closed&&pending.length?`<p>${tr('你可以带着未完成的事项收束本局；结局不会把它们写成已经完成。')}</p>`:''}
      <button class="text-button" data-view="terminal">${tr('返回当前进程')}</button></section>`;
  }
  continueLabel(life:Life):string {
    if(life.schedule?.active?.kind==='table-note'){
      const next=pending(life.mind)?.next;
      if(next==='first_reply_online')return replyUI.read;
      if(next==='schedule_return')return replyUI.back;
      return replyUI.next;
    }
    return continuationLabel(life);
  }
  notice(life:Life):string {
    const p=life.schedule?.commitments.find(p=>p.id===life.schedule?.active?.id);
    return (life.mind.instance.nodeId==='days_wage'?reportButton(life):'')+transitionNotice(life)+painterDisplay(life)+newsNotice(life)+painterInvitation(life)+(p?.deferredHours?`<aside class="schedule-notice">${tr('连续场景使回应延后了 {hours} 小时；窗口仍为你保留。',{hours:p.deferredHours})}</aside>`:'');
  }
  action(target:HTMLElement,root:HTMLElement):LifeCommand|null {
    if(target.getAttribute('data-pin-receipt')==='rain')return {type:'pin-rain-sample'};
    if(target.getAttribute('data-pin-receipt')==='dog')return {type:'pin-dog-letter'};
    if(target.hasAttribute('data-pin-receipt'))return {type:'pin-ship-receipt'};
    if(target.hasAttribute('data-first-reply'))return {type:'open-first-reply'};
    if(target.hasAttribute('data-gap-material'))return {type:'gap-material'};
    if(target.dataset.catRecord==='terms'||target.dataset.catRecord==='pay')return {type:'cat-record',action:target.dataset.catRecord};
    if(target.dataset.soup)return {type:'open-soup',card:target.dataset.soup as SoupCard};
    if(target.hasAttribute('data-open-report'))return {type:'open-report'};
    if(target.dataset.painterInvite)return {type:'invitation',response:target.dataset.painterInvite as 'accept'|'decline'};
    if(target.dataset.scheduleHours){this.hours=Number(target.dataset.scheduleHours);return null;}
    if(target.dataset.scheduleRespond)return {type:'respond',promiseId:target.dataset.scheduleRespond};
    if(target.hasAttribute('data-schedule-wait'))return {type:'wait',hours:this.hours,missed:[...root.querySelectorAll<HTMLInputElement>('[data-schedule-miss]:checked')].map(e=>e.dataset.scheduleMiss!)};
    return null;
  }
}
export const SCHEDULE_SELECTOR='[data-pin-receipt],[data-first-reply],[data-gap-material],[data-cat-record],[data-soup],[data-open-report],[data-painter-invite],[data-schedule-hours],[data-schedule-respond],[data-schedule-wait]';
