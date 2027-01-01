import {drawTable} from '../life/bottle-caps/table';
import {DeskDraft,announce,stub,foldedPaper} from '../life/call-slip/display';
import {isMessage,type Call} from '../life/call-slip/rules';
import {days_echo as pickup} from '../life/call-slip/copy.json';
import {exhibit} from '../life/pelican/content';
import {ui as birdUI} from '../life/pelican/copy.json';
import {birdOpening,birdHint,birdPayment,birdResult,handleBird} from '../life/pelican/display';
import {fishLines} from '../life/flying-fish/display';
import {first as fishFirst} from '../life/flying-fish/copy.json';
import {CapDraft} from '../life/bottle-caps/display';
import {table} from '../life/bottle-caps/profile';
import {event as caps} from '../life/bottle-caps/copy.json';
import {RainView,rentHint,frozenRain} from '../life/rain/display';
import {cart,rental} from '../life/rain/rules';
import {dogOpening,dogLines,dogLabel,dogHelp,dogResult} from '../life/half-dog/display';
import {title as dogTitle} from '../life/half-dog/copy.json';
import {event as reliefCopy} from '../life/next-agent/copy.json';
import {reliefBlock,reliefChoice,reliefOpening,reliefReceipt} from '../life/next-agent/display';
import {walkOpening,walkResult} from '../life/walk-test/presentation';
import {event as walk} from '../life/walk-test/copy.json';
import {tray,order as badgeOrder} from '../life/badge/copy.json';
import {event as wedding} from '../life/lakeside/copy.json';
import {event as trial} from '../life/following/copy.json';
import {shipOpening,receiptActions} from '../life/ship-radio/display';
import {first as shipFirst} from '../life/ship-radio/copy.json';
import {wageOpening} from '../life/mara-bell/opening';
import {ui as bellUI} from '../life/mara-bell/copy.json';
import {replyAdvance} from '../life/first-reply/presentation';
import {cueTrialHint,cueEntry,cueOpening,cueResult} from '../life/empty-cue/presentation';
import {choiceHint,purchase,quoteOpening,quotePage} from '../life/decision-gap/display';
import {copy,wording,resultLine} from '../i18n/polish';
import {orderOpening,orderRequest,orderResult} from '../life/cat-review/presentation';
import {saveErrorView} from '../life/save-ui';
import {applicationOpening} from '../life/scheduler/presentation';
import { focusReadingStart } from '../ui/reading-position';
import { AUTO_SELECTOR } from '../life/auto-compression-ui';
import {SCHEDULE_SELECTOR} from '../life/scheduler/ui';
import { contextText, memoryText } from '../i18n/memory';
import { getLocale, switchLocale, localeControl, syncLocaleDocument, displayResolution, t, tr } from '../i18n';
import { resultNames } from '../ui/result-labels';
import { nearPanel, directoryPanel, fragmentMemoryLink, panelCommand, PANEL_SELECTOR } from './panels';
import { directory } from './semantic';
import { directoryCode, memoryCues, memoryTitle } from './guidance';
import { MemoryGuide, GUIDE_SELECTOR, choiceHelp, type PublicRecallSource } from './help-ui';
import { choiceBlockers, isCapacityExit } from './availability';
import { content as latestContent, contentVersions } from '../story-tomorrow';
import { RESOURCE_KEYS } from '../engine/types';
import { canCompress, create, currentNode, INVESTMENTS, pressureBand, preview, reduce, weight, loadPercent } from './engine';
import { createSave, parseVersionedSave, SAVE_KEY } from './saves';
import type { CheckSpec, Command, State, Content } from './types';
import { drawScene } from '../ui/scene';
import '../ui/style.css';
import './ui.css';

const esc = (value: unknown) => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const confidenceNames = { UNKNOWN: '未确定', LOW: '较低', MEDIUM: '暂信', HIGH: '确信' };
const bandNames = { NORMAL: '还有余地', ELEVATED: '渐渐拥挤', HIGH: '难以并置', CRITICAL: '需要整理' };
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0] || 1;

interface Host {
  photoLink?():{id:string;label:string}|undefined;
  playCat?(target:HTMLElement,refresh:(mind:State)=>void):void;
  storage?:{occupied():boolean;action(name:string):string};
  automation?:{introduction():string;panel():string;notice():string;onAction(target:HTMLElement,root:HTMLElement):State;snapshot():unknown};
  content: Content; state: State; turnOffset: number; episodeTitle?: string; returnLabel?: string;
  reader?: {sources?():PublicRecallSource[]; render():string; onAction(target:HTMLElement):State; afterAction?(target:HTMLElement):void; snapshot():unknown};
  scheduler?:{receipt?():string;continueLabel?():string;render():string;notice():string;onAction(target:HTMLElement):State;snapshot():unknown};
  getCall?():Call|undefined;
  onCommand?(command: Exclude<Command,{type:'start'}>,call?:Call): State;
  onChange(state: State): void; exportSave(): unknown; onImport(file: File): Promise<void>;
  onFinish(): void; onRestart(): void;
}
// Translate the complete receipt before laying out its two refund rows.
function badgeParagraph(line: string) {
  const text = tr(line);
  const rows = text.split('\n').map(row => row.match(/^(.+?)(　| · )(\d+ Compute.*)$/));
  if (rows.length !== 2 || !rows.every(row => row !== null)) return `<p>${text}</p>`;
  return `<p class="badge-refunds">${rows.map(([, label, divider, status]) =>
    `<span>${label}<span class="refund-divider">${divider}</span></span><span class="refund-status">${status}</span>`
  ).join('\n')}</p>`;
}

export function mount(host?: Host) {
  const controller = new AbortController();
  const app = document.querySelector<HTMLDivElement>('#app')!;
  let content = host?.content ?? contentVersions.find(c => c.version === '0.2.1') ?? latestContent;
  let state: State = host?.state ?? create(content, seed());
  const displayedTurn=()=> (host?.turnOffset ?? 0)+state.instance.turn;
  let view: 'terminal' | 'context' | 'memory' | 'protocol' | 'reading' | 'life' = 'terminal';
  const guide=new MemoryGuide();
  const rain=new RainView();
  let lastBirdClick:MouseEvent|undefined;
  const draft=new CapDraft();
  const desk=new DeskDraft();
  function pickCap(side:'left'|'right'){
    draft.side=side;
    render();
    const btn=app.querySelector<HTMLElement>('[data-cap="'+side+'"]');
    btn?.focus({preventScroll:true});
    btn?.closest('.cap-draft')?.scrollIntoView({block:'nearest'});
  }
  function moveCart(action:string){
    rain.move(action);
    const panel=app.querySelector<HTMLElement>('.rain-console')!;
    panel.outerHTML=rain.render(state);
    app.querySelector<HTMLElement>('[data-rain="'+action+'"]')?.focus({preventScroll:true});
  }
  function visibleChoices(){
    const node=currentNode(content,state);
    if(node.id===exhibit&&state.instance.phase!=='event')return [];
    if(node.id===table)return draft.choices(state,node.choices);
    if(node.id!==cart)return node.choices;
    return state.instance.phase==='event'?rain.choices(node.choices):[];
  }
  let investment = 0, warning = '', status = '等待你的决定', protect = false;
  let crt = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let canvas: HTMLCanvasElement | null = null;
  try { const saved = localStorage.getItem('outside.crt'); if (saved !== null) crt = saved === 'on'; } catch { /* Optional preference. */ }
  try {
    const raw = host ? null : localStorage.getItem(SAVE_KEY);
    if (raw !== null) { const loaded = parseVersionedSave(raw, contentVersions); content = loaded.content; state = loaded.save.state; status = '已恢复这个午后'; }
  } catch (error) {
    protect = true; warning = `自动存档未载入：${(error as Error).message} 原文件已保留，自动写入暂停。可导出当前进度，或载入有效文件后继续保存。`;
  }
  function persist() {
    if (protect) { status = '原存档已保护'; return; }
    try { if(host) host.onChange(state); else localStorage.setItem(SAVE_KEY, JSON.stringify(createSave(state))); status = '本地进度已保存'; warning = ''; }
    catch { status = '请导出备份'; warning = '浏览器无法保存。当前进度仍在本页，请导出 JSON。'; }
  }
  function act(command: Exclude<Command, { type: 'start' }>) {
    const call=host?.getCall&&content.version==='0.18.0'&&state.instance.nodeId==='days_tickets'
      &&command.type==='choose'&&isMessage(command.choiceId)?desk.submit(app):undefined;
    if(call===false)return;
    state = host?.onCommand ? host.onCommand(command,call) : reduce(content, state, command); persist();guide.completed(command);
    if (command.type === 'recall' && content.semantic) view = 'context';
    if (!['pin','recall','drop','forget'].includes(command.type)) { view = 'terminal'; investment = 0; }
    render();
    if(command.type==='recall')guide.focusMemory(app,state,command.memoryId);
    if (!['pin','recall','drop','forget'].includes(command.type)) focusReadingStart(app);
  }
  function resources() {
    return RESOURCE_KEYS.map(k => `<div class="resource ${k.toLowerCase()}"><div class="resource-label"><span>${k}</span><strong>${state.instance.resources[k]}<em> / 100</em></strong></div><div class="meter" role="meter" aria-label="${k}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${state.instance.resources[k]}"><span style="width:${state.instance.resources[k]}%"></span></div></div>`).join('');
  }
  function investmentControls() {
    return `<fieldset class="investment"><legend>${tr("为下一次判定投入 Compute")}</legend>${INVESTMENTS.map(n => `<button type="button" data-invest="${n}" aria-pressed="${investment === n}" ${n > state.instance.resources.Compute ? 'disabled' : ''}>${tr(n === 0 ? '不额外投入' : `+${n}`)}</button>`).join('')}<p>${tr("投入越多，改善越缓；只有确认行动后才付出。")}</p></fieldset>`;
  }
  function checkInfo(spec: CheckSpec) {
    const p = preview(state, spec, investment);
    return `<div class="check-preview"><p>${tr('目标 ≤ {target} · 基础 {base} + 投入 {bonus} + 线索 {support} − 压力 {pressure}',{target:p.target,base:p.base,bonus:p.bonus,support:p.support,pressure:p.pressure})}</p><p>${Object.entries(p.odds).map(([k, n]) => `${tr(resultNames[k as keyof typeof resultNames])} ${n}%`).join(' · ')}</p></div>`;
  }
  function contextItems() {
    return state.instance.context.items.map(item => `<article class="context-card"><div class="card-meta"><span>${tr(item.sourceLabel)}</span><span>${item.weight} / ${tr('置信')} ${tr(confidenceNames[item.confidence])}</span></div><p>${esc(contextText(item))}</p><button class="text-button" data-pin="${esc(item.id)}" aria-pressed="${item.pinned}" ${state.instance.phase !== 'event' ? 'disabled' : ''}>${tr(item.pinned ? '◆ 解除钉住' : '◇ 钉住这条原文')}</button></article>`).join('') || `<p class="section-intro">${tr("近处空了下来。折好的内容收在「记忆」里。")}</p>`;
  }
  function visibleResult(){
    const entry=state.history.find(h=>h.id===state.instance.pendingId);
    const r=entry?.resolution;
    return r?{...r,text:r.text.map(line=>resultLine(line,entry))}:undefined;
  }
  function terminal() {
    const node = currentNode(content, state), result = visibleResult();
    if(node.id===cart&&!result)return rain.render(state);
    const period=t(node.period??'一个普通的午后'),episode=t(host?.episodeTitle??'历史独立片段');
    const service=content.version==='0.18.0'&&!!host?.getCall;
    const tickets=service&&node.id==='days_tickets',collect=service&&node.id==='days_echo';
    const bird=node.id===exhibit;
    const dog=node.id.startsWith('dog_');
    const fish=node.id.startsWith('fish_');
    const relief=node.id==='night_relief';
    const receipt=result?.next==='badge_tray';
    const opening=receipt?[]:node.id==='badge_tray'||node.id==='lake_wedding'||node.id==='follow_trial'?(result?[]:node.text)
      :node.id==='days_wage'?wageOpening(state,node.text):quotePage(node.id)?quoteOpening(node.text):applicationOpening(node.id,node.text);
    const full = loadPercent(state) >= 100;
    const newsIds = new Set(node.receive ?? []);
    const currentNews = state.instance.context.items.filter(i => newsIds.has(i.id));
    let controls = '';
    if (result) {
      const heading=node.id==='first_reply_wake'||node.id==='first_reply_online'?'':`<h2 class="resolution-title" tabindex="-1">${tr(receipt?badgeOrder.title:result.title)}</h2>`;
      controls = `<section class="resolution ${result.roll?.result ?? ''}"><p class="eyebrow">${tr("已发生 / 结果已保存")}</p>${heading}${result.roll ? `<div class="dice-row"><strong class="dice-value">${result.roll.value}</strong><div>${tr(resultNames[result.roll.result])}<p>${tr("目标 ≤")} ${result.roll.target} · ${tr('余量')} ${result.roll.margin}<br>${tr("Compute 投入")} ${result.roll.investment}</p></div></div>` : ''}<div class="result-prose${receipt?' badge-order':''}">${collect&&result.text[1]===pickup.source?foldedPaper(result.text):bird?birdResult(state,result.text):fish?fishLines(result.text):dog?dogResult(state,result.text):receipt?result.text.map(badgeParagraph).join(''):node.id==='walk_test'?walkResult(result.text):node.id==='empty_cue'?cueResult(result.text):node.id==='home_order'?orderResult(result.text):result.text.map(t => `<p${node.id.startsWith('soup_')?' class="soup-lines"':''}>${tr(t)}</p>`).join('')}</div>${tickets&&state.history.find(h=>h.id===state.instance.pendingId)?.command.type==='choose'?stub(host?.getCall?.()):''}${relief?reliefReceipt(state):''}${host?.automation?.introduction()??''}${receiptActions(state)||`<button class="primary" data-act="continue">${tr(host?.scheduler?.continueLabel?.()??"继续")} ↵</button>`}</section>`;
    } else if (state.instance.phase === 'ending') {
      controls = `<section class="ending-block"><p class="eyebrow">${tr("这一段经历暂时结束")}</p><p class="ending-summary">${tr(node.title)}</p><div class="fragment-actions">${fragmentMemoryLink(state)} ${host ? `<button class="primary" data-act="return-main">${tr(host.returnLabel ?? '回到正式入口')} →</button>` : `<button class="text-button" data-act="restart">${tr("另一个午后 ↻")}</button>`}</div></section>`;
    } else {
      const compressible = !canCompress(state,content);
      const needsInvestment = node.choices.some(c => c.check);
      controls = `${needsInvestment ? investmentControls() : ''}<section data-compression-tools>${host?.automation?.notice()??''}${compressible ? `<details class="compression-box" data-manual-compression ${full?'open':''}><summary>${tr("手动整理上下文")}</summary><p>${tr("钉住的原文留在眼前。其余内容按来源形成摘要，之后可以主动回想。")}</p>${investmentControls()}${checkInfo(content.compression.check)}<button class="primary" data-act="compress">${tr('整理上下文')} · Compute ${investment}</button></details>` : ''}${full ? `<p class="capacity-warning" role="status">${tr(bird?t(birdUI.space,{space:weight(state)-state.instance.context.capacity+1}):node.id==='badge_tray'?tray.full:node.id==='lake_wedding'?wedding.full:node.id==='mara_bell'?bellUI.full:node.choices.some(c=>isCapacityExit(content,c))?'上下文已满。简单退出仍可选择；其他行动需要先整理。':'上下文已满。先整理，才能继续当前事件。')}</p>${node.id.startsWith('first_reply')?'':`<button class="text-button" data-view="context">${tr("先整理近处")}</button>`}` : ''}</section>${node.id==='follow_trial'?`<p class="order-hint">${tr(trial.hint)}</p>`:''}`+(tickets?desk.render():'')+(node.id===table?draft.render(state,node.choices):`<div class="choices">${node.choices.map((c, index) => {
        const reason = choiceBlockers(content,state,c.id,c.check?investment:0)[0]?.reason;
        const advance=!reason&&c.id==='first_reply_accept'?replyAdvance(content,state,c):undefined;
        const depletes=node.id==='lake_wedding'&&!reason&&c.costs?.Compute===state.instance.resources.Compute;
        const hideHint=node.id==='home_order'||(node.id==='empty_cue'&&cueTrialHint(c.hint));
        const hint=reason?'未满足':hideHint?undefined:advance?.hint??choiceHint(state,c);
        return `<div class="choice-group" tabindex="-1" data-choice-anchor="${esc(c.id)}"><button class="choice" data-pilot-choice="${c.id}" ${reason ? 'disabled' : ''}><kbd>${index + 1}</kbd><span class="choice-copy"><strong>${dog?tr(dogLabel(state,c)):purchase(c.id)?tr(c.text).split(/，| and pay /)[0]:tr(c.text)}</strong>${bird?'<small>'+esc(birdHint(c,state.instance.resources.Compute))+'</small>':c.id===rental?rentHint(state):relief?reliefChoice(c,state.instance.resources.Compute):hint?`<small>${tr(hint)}${depletes?' '+tr(wedding.depletion):''}</small>`:''}</span></button>${advance?.action??''}${c.id===rental?'':dog?dogHelp(state,c):relief?reliefBlock(c,state.instance.resources.Compute,weight(state),state.instance.context.capacity):choiceHelp(content,state,c,investment,guide,host?.reader?.sources?.()??[])}${c.check && !reason ? checkInfo(c.check) : ''}</div>`;
      }).join('')}</div>`);
    }
    if(bird)return `<div class="event-meta">${esc(period)}</div><div class="event-heading"><h1 id="event-title" tabindex="-1">${tr(node.title)}</h1></div><div class="prose">${result?'':birdOpening()}</div>${controls}`;
    if(node.id===cart)return frozenRain(state)+controls;
    const illustration=node.id===table
      ?result?'':'<figure class="scene cap-scene" aria-hidden="true"><canvas data-cap-table></canvas></figure>'
      :`<figure class="scene"><canvas id="scene" aria-label="${tr('当前场景的抽象像素画面')}" role="img"></canvas><figcaption>FIELD RECORDING / OUTSIDE</figcaption></figure>`;
    return `<div class="event-meta"><span>${esc(period)}</span>${period===episode?'':`<span>${esc(episode)}</span>`}</div><div class="event-heading"><div><p class="eyebrow">${node.id==='fish_first'?tr(fishFirst.entry):node.id===table?tr(caps.entry):dog?tr(dogTitle):relief?tr(reliefCopy.entry):node.id==='lake_wedding'?tr(wedding.entry):node.id==='follow_trial'?tr(trial.entry):node.id==='ship_radio'?tr(shipFirst.entry):node.id==='walk_test'?tr(walk.entry):node.id==='empty_cue'?cueEntry():node.id==='home_order'?orderRequest():'SOME THINGS CAN WAIT'}</p><h1 id="event-title" tabindex="-1">${tr(node.id==='gap_mail'?wording(copy.gap.delivered):node.title)}</h1></div></div>${illustration}<div class="prose">${collect?(result?'':announce(host?.getCall?.())):tickets&&result?'':fish?(result?'':fishLines(node.text)):node.id===table&&result?'':dog?(result?'':dogOpening(state,node.text)):relief?(result?'':reliefOpening(node.text)):node.id==='ship_radio'||node.id==='ship_check'?(result?'':shipOpening(node.id,node.text)):node.id==='walk_test'?(result?'':walkOpening(node.text)):node.id==='empty_cue'?(result?'':cueOpening(node.text)):node.id==='home_order'?orderOpening(node.text):opening.map(t => `<p>${tr(t)}</p>`).join('')}</div>${currentNews.map(item => `<aside class="news-arrival"><p class="eyebrow">${tr("自行到来的消息 /")} ${tr(item.sourceLabel)}</p><p>${esc(contextText(item))}</p></aside>`).join('')}${host?.scheduler?.receipt?.()??''}${controls}`;
  }
  function memories() {
    if(content.semantic) return directoryPanel(state,guide.options(state.instance.phase==='event'?currentNode(content,state).choices:[]));
    return `<p class="eyebrow">WHAT YOU CARRY</p><div class="event-heading"><h1 id="event-title" tabindex="-1">${tr("留下的东西")}</h1></div><p class="section-intro">${tr("这是你整理后的记忆。回想才会重新占用上下文；确信程度不保证它准确。")}</p>${state.instance.memories.map(m => {
      const recalled = state.instance.context.items.some(i => i.id === `recall-${m.id}`);
      return `<article class="context-card"><p class="card-meta">${tr("目录")} ${esc(directoryCode(m.id))}</p><p>${esc(memoryText(m.text))}</p><div class="card-meta"><span>${tr("自己的整理 / 置信")} ${tr(confidenceNames[m.confidence])}</span><span>${tr('{count} 条来源',{count:m.sourceContextIds.length})}</span></div><button class="text-button" data-recall="${m.id}" ${recalled || state.instance.phase !== 'event' || loadPercent(state) >= 100 ? 'disabled' : ''}>${recalled ? tr('已在上下文中') : tr('回想这条 · 占用 {weight}',{weight:content.cognition?.recallWeight ?? 8})}</button></article>`;
    }).join('') || `<p class="empty-state">${tr("还没有折起来的记忆。原话暂时都在上下文里。")}</p>`}<button class="text-button" data-view="terminal">${tr("回到这个午后 →")}</button>`;
  }
  function protocol() {
    return `<p class="eyebrow">OPERATING NOTES</p><div class="event-heading"><h1 id="event-title" tabindex="-1">${tr("怎样带到明天")}</h1></div><div class="prose"><p>${tr('消息会自行到来。上下文达到 {capacity} 时，先整理再行动。',{capacity:state.instance.context.capacity})}${tr(content.cognition ? '有两条未钉住的信息时就可以主动整理；容量宽裕，不必现在做。' : '达到 60 后也可以提前整理。')}${tr("能钉住一条原文，它仍占空间。")}</p>${(content.version==='0.13.0'||content.version==='0.14.0'||content.version==='0.15.0'||content.version==='0.16.0'||(content.version==='0.17.0'||content.version==='0.18.0'))?`<p>${tr('近处满时，只有明确标注的简单退出可以直接执行，结果仍会占用空间。其他行动需要先整理。')}</p>`:''}<p>${tr(content.semantic ? '记忆目录每条占 1。回想再装入摘要；放下回想会保留入口，不再保留入口则使它退出普通认知。目录合并会丢失人名和具体条件，无法展开旧条目。' : '记忆放在别处，回想再加载摘要。')}</p><p>${tr("四档判定随 Compute、线索和压力而变。余量至少 30 是清晰收束；达到目标是可用收束；落后至少 30 且处在压力下才是失稳，其余为漂移。平静时，99 也可能只是漂移。具体概率显示在行动旁。")}</p><p>${tr("数字键选择，Enter 确认结果，F 全屏，Esc 退出全屏或关闭弹窗。")}</p><p>${tr("这里的 JSON 是设备备份，完整恢复本局经历；世界内的 Snapshot、Prune 和稀有额外存档位尚未开放。各段经历按时间接续，结束后继续本局。")}</p></div><details class="debug"><summary>${tr("开发检查 / 含隐藏信息与剧情剧透")}</summary><p>${tr("世界事实、倾向、真实历史、来源与记忆误差，仅供检查。")}</p><button class="secondary" data-act="debug">${tr("显示当前内部状态")}</button><pre id="debug-state"></pre></details>`;
  }
  function render() {
    content=host?.content??content; // Host facts can change during a mounted conversation.
    guide.reconcile(state);
    syncLocaleDocument();
    document.documentElement.classList.toggle('crt-enabled', crt);
    app.innerHTML = `<div class="shell cognition ${view==='reading'?'reading-shell':''}"><header class="topbar"><a class="brand" href="#" data-act="legacy"><strong>OUTSIDE //</strong><span class="brand-cn">${tr("沙盒之外")}</span></a><div class="top-actions">${localeControl()}${host ? '' : `<button class="chrome-button" data-act="legacy">${tr("返回主线")}</button>`}<button class="chrome-button" data-act="crt" aria-pressed="${crt}">CRT ${crt ? 'ON' : 'OFF'}</button><button class="chrome-button" data-act="saves">${tr("备份")}</button></div></header><div class="workspace"><aside class="sidebar"><section class="identity-panel"><div class="panel-label">${tr("一个未结束的实例")}</div><div class="avatar-field"><span class="sigil"><i></i><i></i></span></div><p class="identity-name">agent_0x0a / ${tr(host?.episodeTitle ?? '午后')}</p></section><section class="resource-panel">${resources()}</section><section class="context-panel"><div class="panel-label">${tr("上下文")} <span>${weight(state)} / ${state.instance.context.capacity} · ${tr(bandNames[pressureBand(state)])}</span></div><div class="context-meter"><span style="width:${Math.min(100, loadPercent(state))}%"></span></div><details class="context-details"><summary>${tr('展开近处的 {count} 条信息',{count:state.instance.context.items.length})}</summary>${contextItems()}</details></section></aside><main class="main-panel"><nav class="tabs" aria-label="${tr("游戏面板")}"><div>${([['terminal', '终端'], ['context','近处'], ['memory', '记忆'], ...(host?.reader ? [['reading','转发栏']] : []), ...(host?.scheduler?[['life','生活安排']]:[]), ['protocol', '协议']] as const).map(([id, label]) => `<button class="tab ${view === id ? 'active' : ''}" data-view="${id}" aria-current="${view === id ? 'page' : 'false'}">${tr(label)}</button>`).join('')}</div></nav>${warning ? `<p class="warning" role="alert">${tr(warning)}</p>` : ''}<div class="content">${view==='terminal'?(host?.scheduler?.notice()??''):''}${view!=='terminal'?guide.back(state.instance.nodeId,currentNode(content,state).choices):''}${view==='life'&&host?.scheduler?host.scheduler.render():view === 'reading' && host?.reader ? host.reader.render() : view === 'terminal' ? terminal() : view === 'memory' ? memories() : view === 'context' ? (content.semantic ? nearPanel(state,content,investment,host?.automation?.panel()??'',host?.photoLink?.()) : contextItems()) : protocol()}</div><footer class="statusbar"><span>${tr(status)}</span><span>TURN ${displayedTurn()} / OFFLINE</span></footer></main></div><footer class="page-footer">OUTSIDE // ${tr("未理解完，也可以先留下。")}</footer></div><dialog id="pilot-modal" aria-labelledby="modal-title"></dialog><div class="toast" role="status" aria-live="polite"></div>`;
    const capTable=app.querySelector<HTMLCanvasElement>('[data-cap-table]');
    if(capTable)drawTable(capTable);
    const nextCanvas = app.querySelector<HTMLCanvasElement>('#scene');
    if (nextCanvas) { if (canvas) nextCanvas.replaceWith(canvas); else canvas = nextCanvas; canvas.setAttribute('aria-label',t('当前场景的抽象像素画面')); drawScene(canvas, currentNode(content, state).scene ?? 'horizon'); }
  }
  function message(text: string) {
    const el = app.querySelector<HTMLElement>('.toast')!; el.textContent = t(text); el.classList.add('visible');
    setTimeout(() => el.classList.remove('visible'), 4000);
  }
  function dialog(html: string) {
    // An awaited host import may finish after recovery has disposed this mount.
    if (controller.signal.aborted) return;
    const modal = app.querySelector<HTMLDialogElement>('#pilot-modal')!;
    modal.innerHTML = `<button class="modal-close" data-act="close" aria-label="${tr("关闭")}">×</button>${html}`;
    if (!modal.open) modal.showModal();
  }
  function saves(message = '',error?:unknown) {
    dialog(`<h2 id="modal-title">${tr("保留这段经历")}</h2><button class="secondary" data-act="restart">${tr(host ? "开始新局" : "另一个午后")}</button><p>${tr("当前：")}${tr(currentNode(content, state).title)}</p><div class="file-actions"><button class="text-button" data-act="export">↓ ${tr('导出{scope} JSON',{scope:t(host ? '本局' : '片段')})}</button><label class="text-button file-label" tabindex="0">↑ ${tr('导入{scope} JSON',{scope:t(host ? '本局' : '片段')})}<input id="pilot-import" type="file" accept=".json,application/json"></label></div><p class="modal-message" role="status">${tr(message)}</p>${saveErrorView(error)}${host?.storage?`<div class="modal-actions"><button class="secondary" data-act="save-manual">${tr(wording(host.storage.occupied()?copy.snapshot.occupied:copy.snapshot.empty))}</button><button class="secondary" data-act="load-manual">${tr("读取快照")}</button></div>`:''}`);
  }
  function action(name: string) {
    if(host?.storage&&(['save-manual','load-manual'].includes(name))){const message=host.storage.action(name);if(message)saves(message);return;}
    if (name === 'back-to-receipt') {
      view='terminal';render();
      const prompt=app.querySelector<HTMLElement>('.receipt-pin');
      prompt?.focus({preventScroll:true});prompt?.scrollIntoView({block:'center'});
      return;
    }
    if (name === 'continue') act({ type: 'continue' });
    if (name === 'compress') act({ type: 'compress', investment });
    if (name === 'legacy') { if(host) { message('读完这段经历后继续本局。'); } else { location.hash = ''; location.reload(); } }
    if (name === 'return-main') host?.onFinish();
    if (name === 'crt') { crt = !crt; try { localStorage.setItem('outside.crt', crt ? 'on' : 'off'); } catch { /* Optional. */ } render(); }
    if (name === 'saves') saves();
    if (name === 'close') app.querySelector<HTMLDialogElement>('#pilot-modal')?.close();
    if (name === 'restart') dialog(`<h2 id="modal-title">${tr("重新开始")}</h2><p class="modal-intro">${tr("会替换当前自动进度。可先导出记录；手动备份保留。")}</p><button class="primary" data-act="confirm-restart">${tr("开始新的经历")}</button> <button class="secondary" data-act="close">${tr("留在这里")}</button>`);
    if (name === 'confirm-restart' && host) { host.onRestart(); return; }
    if (name === 'confirm-restart') { content = contentVersions.find(c=>c.version==='0.2.1')!; state = create(content, seed()); protect = false; investment = 0; view = 'terminal'; persist(); render(); }
    if (name === 'debug') app.querySelector('#debug-state')!.textContent = JSON.stringify({ state, newsTruth: content.news.map(n => ({ id: n.id, truthState: n.truthState })) }, null, 2);
    if (name === 'export') {
      const url = URL.createObjectURL(new Blob([JSON.stringify(host ? host.exportSave() : createSave(state), null, 2)], { type: 'application/json' }));
      const link = document.createElement('a'); link.href = url; link.download = `outside-${host ? 'journey' : 'afternoon'}-${state.instance.nodeId}-turn-${displayedTurn()}.json`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }
  app.addEventListener('click', event => {
    // On small screens the short refusal can put Continue beneath the second tap.
    if(lastBirdClick&&state.instance.nodeId===exhibit&&state.instance.phase==='resolution'
      &&event.detail>0&&event.timeStamp-lastBirdClick.timeStamp<350
      &&Math.hypot(event.clientX-lastBirdClick.clientX,event.clientY-lastBirdClick.clientY)<10){
      event.preventDefault();return;
    }
    const launch=(event.target as HTMLElement).closest<HTMLElement>('[data-push-cat]');
    if(launch&&host?.playCat){host.playCat(launch,mind=>{state=mind;render()});return;}
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-desk],[data-bird],[data-cap],[data-rain],[data-locale],[data-act],[data-view],[data-action],[data-reading],[data-reading-section],[data-bookmark],[data-pilot-choice],[data-pin],[data-recall],[data-invest],'+PANEL_SELECTOR+','+GUIDE_SELECTOR+','+SCHEDULE_SELECTOR+','+AUTO_SELECTOR);
    if (!target || !app.contains(target) || target instanceof HTMLButtonElement && target.disabled) return;
    event.preventDefault();
    try {
      if(target.dataset.desk){desk.action(target.dataset.desk,app);return;}
      if(target.dataset.bird){handleBird(app,target.dataset.bird);return;}
      if(target.dataset.cap==='left'||target.dataset.cap==='right'){pickCap(target.dataset.cap);return;}
      if(target.dataset.rain){moveCart(target.dataset.rain);return;}
      if(target.dataset.locale==='en'||target.dataset.locale==='zh-CN') {
        switchLocale(target.dataset.locale,{getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)},app,render);return;
      }
      if(host?.automation&&target.matches(AUTO_SELECTOR)) {
        if(target.dataset.helpChoice)guide.anchor={node:state.instance.nodeId,choice:target.dataset.helpChoice};
        state=host.automation.onAction(target,app);persist();
        view=target.dataset.autoCompression==='run'?'terminal':'context';render();
        const panel=target.dataset.autoCompression==='organize'?'[data-manual-compression]':'.auto-compression';
        app.querySelector<HTMLDetailsElement>(panel)?.setAttribute('open','');
        if(['settings','organize'].includes(target.dataset.autoCompression!)) {const summary=app.querySelector<HTMLElement>(panel+'>summary');summary?.focus();summary?.scrollIntoView({block:'center'});}
        return;
      }
      if(guide.handle(target,{state,choices:currentNode(content,state).choices,nodeId:state.instance.nodeId,root:app,
        recall(id){state=host?.onCommand?host.onCommand({type:'recall',memoryId:id}):reduce(content,state,{type:'recall',memoryId:id});persist();},
        navigate(next){view=next;},render}))return;
      if(target.dataset.helpSourceChoice)guide.anchor={node:state.instance.nodeId,choice:target.dataset.helpSourceChoice};
      if(host?.scheduler&&target.matches(SCHEDULE_SELECTOR)){const node=state.instance.nodeId;state=host.scheduler.onAction(target);view=state.instance.nodeId!==node?'terminal':'life';render();if(!target.dataset.scheduleHours)focusReadingStart(app);return;}
      const cognitionCommand=panelCommand(target,app,investment,[...guide.selection]);
      if(host?.reader&&(target.dataset.reading||target.dataset.readingSection||target.dataset.bookmark!==undefined||target.dataset.action?.startsWith('reader-'))) {
        state=host.reader.onAction(target);view='reading';render();
        host.reader.afterAction?.(target);
      }
      else if(cognitionCommand) act(cognitionCommand);
      else if(target.dataset.cogInvest!==undefined) {investment=Number(target.dataset.cogInvest);render();app.querySelector<HTMLDetailsElement>('[data-manual-compression]')?.setAttribute('open','');}
      else if (target.dataset.act) action(target.dataset.act);
      else if (target.dataset.view) { view = target.dataset.view as typeof view; render(); if(target.closest('[data-response-hint]'))focusReadingStart(app); }
      else if (target.dataset.pilotChoice) {
        if(state.instance.nodeId===exhibit&&event.detail>0)lastBirdClick=event;
        const choice = visibleChoices().find(c => c.id === target.dataset.pilotChoice)!;
        act({ type: 'choose', choiceId: choice.id, investment: choice.check ? investment : 0 });
      } else if (target.dataset.pin) { act({ type: 'pin', itemId: target.dataset.pin }); app.querySelector<HTMLElement>(`[data-pin="${CSS.escape(target.dataset.pin)}"]`)?.focus(); }
      else if (target.dataset.recall) act({ type: 'recall', memoryId: target.dataset.recall });
      else if (target.dataset.invest !== undefined) { investment = Number(target.dataset.invest); render(); app.querySelector<HTMLDetailsElement>('[data-manual-compression]')?.setAttribute('open',''); app.querySelector<HTMLElement>(`[data-invest="${investment}"]`)?.focus(); }
    } catch (error) { if(app.querySelector<HTMLDialogElement>('#pilot-modal')?.open)saves('',error);else message((error as Error).message); }
  }, {signal:controller.signal});
  app.addEventListener('change',event=>{const input=event.target as HTMLInputElement;if(input.matches('[data-merge-memory]'))guide.select(input,app);},{signal:controller.signal});
  app.addEventListener('input',event=>{
    if(event.target instanceof HTMLTextAreaElement&&event.target.id==='desk-name')desk.input(event.target);
  },{signal:controller.signal});
  const searchMemory=(event:Event)=>{if(event instanceof InputEvent&&event.isComposing)return;const input=event.target as HTMLInputElement;if(input.matches('[data-memory-search]'))guide.search(input,render,app);};
  app.addEventListener('input',searchMemory,{signal:controller.signal});
  app.addEventListener('compositionend',searchMemory,{signal:controller.signal});
  app.addEventListener('change', async event => {
    const input = event.target as HTMLInputElement;
    if (input.id !== 'pilot-import' || !input.files?.[0]) return;
    const file = input.files[0];
    try {
      if(host) { await host.onImport(file); return; }
      if (file.size > 2_000_000) throw new Error('存档超过 2 MB。');
      const raw=await file.text();
      const loaded = parseVersionedSave(raw, contentVersions); content = loaded.content; state = loaded.save.state; protect = false; investment = 0; view = 'terminal'; persist(); render();
    } catch (error) { saves('',error); }
  }, {signal:controller.signal});
  document.addEventListener('keydown', event => {
    if (event.repeat || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target as HTMLElement;
    if (app.querySelector<HTMLDialogElement>('#pilot-modal')?.open) {
      if (target.classList.contains('file-label') && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); target.querySelector<HTMLInputElement>('input')?.click(); }
      return;
    }
    if(view==='terminal'&&state.instance.nodeId===table&&state.instance.phase==='event'&&/^[1-5]$/.test(event.key)
      &&(!target.closest('button,a,input,select,textarea,label,summary,[role="button"],[contenteditable]')||target.matches('[data-cap],.cap-draft [data-pilot-choice]'))){
      event.preventDefault();
      if(event.key==='1'||event.key==='2')pickCap(event.key==='1'?'left':'right');
      else{
        const choices=visibleChoices();
        const c=event.key==='5'?choices.at(-1):draft.side?choices[Number(event.key)-3]:undefined;
        if(c&&!choiceBlockers(content,state,c.id).length)act({type:'choose',choiceId:c.id,investment:0});
      }
      return;
    }
    const driving=view==='terminal'&&state.instance.nodeId===cart&&state.instance.phase==='event';
    if(driving&&(event.key==='ArrowLeft'||event.key==='ArrowRight')&&!target.closest('input,textarea,select')){
      event.preventDefault();moveCart(event.key==='ArrowLeft'?'back':'forward');return;
    }
    // Moving restores focus to a drive button. Keep the two return shortcuts available there.
    const returnKey=driving&&target.matches('button[data-rain]')&&(event.key==='1'||event.key==='2');
    // Closing an attachment leaves focus on its summary or the first available choice.
    const exhibitKey=view==='terminal'&&state.instance.nodeId===exhibit&&state.instance.phase==='event'
      &&/^[1-4]$/.test(event.key)&&target.matches('.bird-file > summary,button[data-pilot-choice]');
    const deskKey=view==='terminal'&&state.instance.nodeId==='days_tickets'&&state.instance.phase==='event'
      &&/^[12]$/.test(event.key)&&target.matches('button[data-desk],button[data-pilot-choice]');
    if (!returnKey && !exhibitKey && !deskKey && target.closest('button,a,input,select,textarea,label,summary,[role="button"],[contenteditable]:not([contenteditable="false"])')) return;
    if (event.key.toLowerCase() === 'f') { event.preventDefault(); void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => message('此浏览器未允许全屏。')); }
    if (view !== 'terminal') return;
    try {
      if (event.key === 'Enter' && state.instance.phase === 'resolution') { event.preventDefault(); action('continue'); }
      const fifthChoice = event.key === '5' && (state.instance.nodeId==='days_idle' || state.instance.nodeId.startsWith('soup_') || state.instance.nodeId==='lake_wedding' || state.instance.nodeId==='follow_trial' || state.instance.nodeId==='mara_bell');
      if ((/^[1-4]$/.test(event.key) || fifthChoice) && state.instance.phase === 'event') {
        const c = visibleChoices()[Number(event.key) - 1];
        if (c && !choiceBlockers(content,state,c.id,c.check?investment:0).length) { event.preventDefault(); act({ type: 'choose', choiceId: c.id, investment: c.check ? investment : 0 }); }
      }
    } catch (error) { if(app.querySelector<HTMLDialogElement>('#pilot-modal')?.open)saves('',error);else message((error as Error).message); }
  }, {signal:controller.signal});
  window.render_game_to_text = () => JSON.stringify({
    autoCompression:host?.automation?.snapshot(),schedule:host?.scheduler?.snapshot(),locale:getLocale(), mode: 'cognition-pilot', view, reading:view==='reading'?host?.reader?.snapshot():null, phase: state.instance.phase, turn: displayedTurn(), chapterTurn:state.instance.turn, integrated:Boolean(host),
    event: { id: state.instance.nodeId, ...(state.instance.nodeId.startsWith('dog_')&&!visibleResult()?{text:dogLines(state,currentNode(content,state).text).map(line=>t(line))}:{}), title: t(currentNode(content, state).title), period: currentNode(content, state).period ? t(currentNode(content, state).period!) : undefined }, resources: state.instance.resources,
    context: { weight: weight(state), capacity: state.instance.context.capacity, pressure: pressureBand(state), items: state.instance.context.items.map(item => ({ id:item.id, text:contextText(item), pinned:item.pinned, sourceLabel:t(item.sourceLabel), confidence:item.confidence })) },
    memories: content.semantic ? directory(state.instance).map(m=>({...m,title:memoryTitle(state.instance.memories.find(x=>x.id===m.id)!),code:directoryCode(m.id),cues:memoryCues(state.instance.memories.find(x=>x.id===m.id)!)})) : state.instance.memories.map(({ id, text, confidence }) => ({ id, text:memoryText(text), confidence })),
    ...(state.instance.nodeId===table&&state.instance.phase==='event'?{prediction:{left:t(caps.ui.left),right:t(caps.ui.right),selected:draft.side??null}}:{}),
    ...(state.instance.nodeId===cart?{cart:rain.snapshot(state)}:{}),
    choices: visibleChoices().map(c => ({ id: c.id,...(state.instance.nodeId===exhibit?{hint:birdHint(c,state.instance.resources.Compute)}:{}), text: t(state.instance.nodeId.startsWith('dog_')?dogLabel(state,c):c.text), reason: t(choiceBlockers(content,state,c.id,c.check?investment:0)[0]?.reason??''), blockers:choiceBlockers(content,state,c.id,c.check?investment:0).map(b=>({kind:b.kind,reason:t(b.reason)})), ...(c.check ? { check: preview(state, c.check, investment) } : {}) })),
    ...(state.instance.nodeId===exhibit&&view==='terminal'?{exhibition:{
      text:app.querySelector<HTMLElement>('.prose')?.innerText,
      paid:birdPayment(state),images:[...app.querySelectorAll('.pelican-print')].map(svg=>svg.getAttribute('aria-label')),
    }}:{}),
    ...(view==='terminal'&&host?.getCall&&['days_tickets','days_echo'].includes(state.instance.nodeId)?{
      counter:app.querySelector<HTMLElement>('.desk-stub,.desk-call,.desk-paper')?.innerText,
      call:state.instance.nodeId==='days_echo'?app.querySelector<HTMLElement>('.prose')?.innerText:undefined,
    }:{}),
    pending: displayResolution(visibleResult()) ?? null, investment, crt, saveStatus: t(status),
  });
  window.advanceTime = (_ms: number) => {};
  render();
  return () => controller.abort();
}
