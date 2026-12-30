import {pendingSample} from '../life/rain/rules';
import {pin as rainPin} from '../life/bookings/copy.json';
import {pendingLetter} from '../life/half-dog/retained';
import {pin as letterPin} from '../life/half-dog/copy.json';
import {pendingShipLine} from '../life/ship-radio/retained';
import {pinPrompt} from '../life/ship-radio/copy.json';
import { contextText } from '../i18n/memory';
import { tr } from '../i18n';
import { resultNames as names } from '../ui/result-labels';
import { canCompress, INVESTMENTS, loadPercent, preview, weight } from './engine';
import { directoryWeight } from './semantic';
import { visibleMemories, type DirectoryOptions } from './guidance';
import type { Command, Content, State } from './types';
const esc = (s:unknown)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const confidence = {UNKNOWN:'未确定',LOW:'较低',MEDIUM:'暂信',HIGH:'确信'};
const disabled = (b:boolean)=>b?'disabled':'';
// Only lay out the two rows already present on the original, never infer a lost trace.
function nearbyText(id:string,text:string){
  const escaped=esc(text);
  if(!id.startsWith('rain_')||!id.endsWith('_sample'))return escaped;
  return escaped.replace(/^([^\n　]+　)([·─●]{12})$/gm,(_,label,row)=>
    '<span class="rain-reading"><span>'+label+'</span>'+[...row].map(n=>'<span>'+n+'</span>').join('')+'</span>');
}
export function nearPanel(s:State, content:Content, investment:number,automation='',photo?:{id:string;label:string}):string {
  const locked=s.instance.phase==='resolution';
  const sample=pendingSample(s),letter=pendingLetter(s),line=sample??letter??pendingShipLine(s);
  return `<p class="eyebrow">STILL NEARBY / ${weight(s)} OF ${s.instance.context.capacity}</p><h1 id="event-title" tabindex="-1">${tr("近处")}</h1>
  <p class="section-intro">${tr('眼前的经历与正在回想的摘要，共用这片空间。另有 {count} 个记忆入口，占用 {weight}。',{count:s.instance.memories.length,weight:directoryWeight(s.instance)})}</p>
  <section class="context-tools" data-compression-tools>${automation}${manualCompressionPanel(s,content,investment)}</section>
  ${s.instance.context.items.map(i=>`<article class="context-card" tabindex="-1" data-context-id="${esc(i.id)}"><div class="card-meta"><span>${tr(i.sourceLabel)}${i.memoryId?' / '+tr('回想'):''}</span><span>${i.weight} / ${tr('置信')} ${tr(confidence[i.confidence])}</span></div><p>${nearbyText(i.id,contextText(i))}</p>
  ${i.id===photo?.id?`<button class="text-button" data-push-cat="photo">${esc(photo.label)}</button>`:''}
  ${i.pinned&&i.tags.includes('dog_original')?'<p>'+tr(letterPin.kept)+'</p>':''}
  ${i===line?`<p>${tr(sample?(sample.pinned?rainPin.kept:rainPin.locked):letter?letterPin.hint:pinPrompt.locked)} <button class="text-button" data-act="back-to-receipt">${tr(pinPrompt.back)}</button></p>`:''}
  <button class="text-button" data-cog-pin="${esc(i.id)}" aria-pressed="${i.pinned}" ${disabled(locked)}>${tr(i.pinned?'◆ 解除钉住':'◇ 钉住')}</button>
  ${i.memoryId ? `<button class="text-button" data-cog-drop="${esc(i.id)}" ${disabled(locked||i.pinned)}>${tr('放下这次回想 · 保留记忆入口')}</button>`:
  `<details class="forget-note"><summary>${tr("放下这条原文")}</summary><p>${tr("它尚未成为记忆。放下后，普通回想无法取回这段原文。")}</p><button class="text-button" data-cog-drop="${esc(i.id)}" ${disabled(locked||i.pinned)}>${tr("确认放下原文")}</button></details>`}</article>`).join('')||`<p class="empty-state">${tr("近处暂时安静了。记忆目录仍占一点空间。")}</p>`}
<button class="text-button" data-view="terminal">${tr('返回当前对话')}</button>`;
}
export function manualCompressionPanel(s:State,content:Content,investment:number):string {
  const reason=canCompress(s,content),p=preview(s,content.compression.check,investment);
  return `<details class="compression-box" data-manual-compression ${loadPercent(s)>=100?'open':''}><summary>${tr("手动整理上下文")}</summary><p>${tr("相关经历合成摘要。孤立或钉住的信息留下；整理可能省略细节，也可能改变联系。")}</p>
  <fieldset class="investment"><legend>${tr("为这次整理投入 Compute")}</legend>${INVESTMENTS.map(n=>`<button data-cog-invest="${n}" aria-pressed="${n===investment}" ${disabled(n>s.instance.resources.Compute)}>${tr(n===0?'不额外投入':`+${n}`)}</button>`).join('')}</fieldset>
  <p>${tr("目标 ≤")} ${p.target} · ${Object.entries(p.odds).map(([k,n])=>`${tr(names[k as keyof typeof names])} ${n}%`).join(' · ')}</p>
  <button class="primary" data-cog-compress ${disabled(Boolean(reason))}>${tr('整理上下文')} · Compute ${investment}</button>${reason?`<p>${tr(reason)}</p>`:''}</details>`;
}

export function directoryPanel(s:State,options:DirectoryOptions={filter:'all',query:'',tags:[]}):string {
  const locked=s.instance.phase==='resolution';
  const selected=options.selected??[];
  return `<p class="eyebrow">WHAT YOU CARRY / INDEX ${directoryWeight(s.instance)}</p><h1 id="event-title" tabindex="-1">${tr("记忆")}</h1>
  <p class="section-intro">${tr("你知道这些经历还留有入口。回想时，近处装入的是整理后的版本；确信不等于准确。")}</p>
  <div class="memory-tools"><div class="memory-filters" role="group" aria-label="${tr('筛选记忆')}">${(['all','related','nearby'] as const).map((f,i)=>`<button class="text-button" data-memory-filter="${f}" aria-pressed="${options.filter===f}">${tr(['全部','与当前选项有关','已在近处'][i])}</button>`).join('')}</div>
  <label>${tr('搜索可见标题、线索或目录号')}<input type="search" data-memory-search value="${esc(options.query)}" autocomplete="off"></label><p>${tr('较新入口在前；整理顺序不是经历日期。')}</p></div>
  ${visibleMemories(s,options).map(m=>{
    const pinned=s.instance.context.items.some(i=>i.memoryId===m.id&&i.pinned);
    return `<article class="memory-index" data-memory-code="${esc(m.code)}"><div class="memory-index-meta"><span>${tr('目录')} ${esc(m.code)}</span><span>${tr('目录占用 {weight}',{weight:m.indexWeight})}</span></div><h2>${esc(m.title)}</h2>
    ${m.cues.length?`<p class="memory-cues">${m.cues.map(esc).join(' · ')}</p>`:''}
    <p><strong class="memory-status">${tr(m.recalled?'已在近处':!m.memory.body?'无可用摘要':locked?'等待确认结果':m.shortfall?'近处暂时放不下':'未回想')}</strong>${m.recalled?' · '+tr('已加载 {weight} Context',{weight:m.cost}):''}</p>
    ${!m.memory.body?`<p>${tr('当前没有可用的回想入口。')}</p>`:locked&&!m.recalled?`<p>${tr('先确认眼前的结果，再回想；这段摘要仍留在目录中。')}</p>`:m.shortfall&&!m.recalled?`<p>${tr('近处放不下，需先腾出 {count} Context。',{count:m.shortfall})}</p>`:m.fullAfter&&!m.recalled?`<p>${tr('回想后将满载，继续行动还需腾出至少 1 Context。')}</p>`:''}
    ${!m.recalled&&m.memory.body?`<p class="memory-cost">${tr('另占 {cost} Context：{used} → {next} / {capacity}；Compute 不变',{cost:m.cost,used:m.used,next:m.used+m.cost,capacity:m.capacity})}</p>`:''}
    <div class="memory-primary">${m.recalled?`<button class="text-button" data-memory-view="${esc(m.id)}">${tr('查看这段回想')}</button>`:`<button class="text-button" data-cog-recall="${esc(m.id)}" ${disabled(!m.allowed)}>${tr(m.memory.body?'回想摘要 · 另占 {weight}':'暂无可回想摘要',{weight:m.cost})}</button>`}</div>
    <details class="memory-management"><summary>${tr('管理这条记忆')}</summary><p class="card-meta">${tr('置信')} ${tr(confidence[m.memory.confidence])}</p>
    ${pinned?`<p>${tr('这段回想已钉住；先在近处解除，再合并或遗忘。')}</p>`:''}<label class="merge-select"><input type="checkbox" data-merge-memory="${esc(m.id)}" ${selected.includes(m.id)?'checked':''} ${disabled(s.instance.phase!=='event'||pinned||!m.memory.body)}> ${tr('参与目录合并')}</label>
    <details class="forget-note"><summary>${tr('不再保留这个入口')}</summary><p>${tr('这会移除记忆入口及已加载的这次回想。以后无法从普通认知目录找回。被钉住的回想须先解除。')}</p><button class="text-button" data-cog-forget="${esc(m.id)}" ${disabled(locked||pinned)}>${tr('确认不再保留入口')}</button></details></details></article>`;
  }).join('')||`<p class="empty-state">${tr(s.instance.memories.length?'此筛选下没有记忆入口。':'还没有整理出来的记忆入口。')}</p>${s.instance.memories.length?`<button class="text-button" data-memory-reset>${tr('清除搜索，显示全部')}</button>`:`<p>${tr('经历可能仍在近处。你可以先去看看，不必现在整理。')}</p><button class="text-button" data-view="context">${tr('看看仍在近处的经历')}</button>`}`}
  <p data-memory-selection-count>${tr('已选择 {count} 条入口（包含筛选外的选择）',{count:selected.length})}</p><button class="text-button" data-memory-clear-selection>${tr('清空合并选择')}</button>
  <details class="compression-box"><summary>${tr('把几段旧记忆带得更远一点')}</summary><p>${tr('勾选 2–8 条入口，合成一段更粗的回顾。旧入口、人名与具体条件会退出普通认知；新摘要无法展开旧条目。')}</p>
  <label>${tr('整理投入')} <select id="merge-investment">${INVESTMENTS.map(n=>`<option value="${n}" ${disabled(n>s.instance.resources.Compute)}>${n===0?tr('不额外投入'):`Compute ${n}`}</option>`).join('')}</select></label>
  <button class="primary" data-cog-merge data-merge-ready="${s.instance.phase==='event'}" ${disabled(s.instance.phase!=='event'||selected.length<2||selected.length>8)}>${tr('确认合并所选记忆')}</button></details>
  <button class="text-button" data-view="context">${tr('回到近处')} →</button><button class="text-button" data-view="terminal">${tr('返回当前对话')}</button>`;
}
export const PANEL_SELECTOR = '[data-cog-pin],[data-cog-drop],[data-cog-recall],[data-cog-forget],[data-cog-compress],[data-cog-merge],[data-cog-invest]';
export function panelCommand(target:HTMLElement,root:HTMLElement,investment:number,selected?:string[]):Exclude<Command,{type:'start'}>|null {
  if(target.dataset.cogPin) return {type:'pin',itemId:target.dataset.cogPin};
  if(target.dataset.cogDrop) return {type:'drop',itemId:target.dataset.cogDrop};
  if(target.dataset.cogRecall) return {type:'recall',memoryId:target.dataset.cogRecall};
  if(target.dataset.cogForget) return {type:'forget',memoryId:target.dataset.cogForget};
  if(target.hasAttribute('data-cog-compress')) return {type:'compress',investment};
  if(target.hasAttribute('data-cog-merge')) return {type:'merge',investment:Number(root.querySelector<HTMLSelectElement>('#merge-investment')?.value??0),memoryIds:selected??[...root.querySelectorAll<HTMLInputElement>('[data-merge-memory]:checked')].map(i=>i.dataset.mergeMemory!)};
  return null;
}

/** The end of a fragment need not imply that anything was compressed. */
export function fragmentMemoryLink(s:State):string {
 const has=s.instance.memories.length>0;
 return `<button class="primary" data-view="${has?'memory':'context'}">${tr(has?'查看记忆目录':'看看仍在近处的经历')}</button>`;
}
