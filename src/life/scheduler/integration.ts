import {delivered} from '../decision-gap/sheet';
import hints from '../frame-soup/block-hints.json';
import {t} from '../../i18n';
import {soupCards,type SoupCard} from '../frame-soup/content';
import type {Life,LifeCommand} from '../types';
import {contentFor} from '../content';
import {pending,reduce,weight} from '../../cognition/engine';
import {manifestFor} from './content';
import {profileFor} from '../reading-threads/profiles';
import {chosen,completedCore,spaceToRelease} from '../reading-threads/engine';
import type {ReadingWindow} from '../reading-threads/types';
import {addPromises,advanceClock,createSchedule,deliverBeforeJump,due,jump,jumpPreview,setPhase,settleSummaries,windowDecision} from './engine';
export {createSchedule,jumpPreview};
export function readingWindow(life:Life,entrances=true):ReadingWindow|undefined {
  if(!life.schedule?.reading)return undefined;
  return {state:life.schedule.reading,threads:profileFor(life.contentVersion).threads,load:weight(life.mind),capacity:life.mind.instance.context.capacity,entrances,weights:Object.fromEntries(contentFor(life.contentVersion).nodes.map(n=>[n.id,(n.inject??[]).reduce((sum,i)=>sum+i.weight,0)]))};
}
export const scheduled=(life:Life)=>Boolean(life.schedule?.active);
export function location(life:Life) {return life.interlude==='active'||life.chapter==='active'||scheduled(life)?life.mind.instance.nodeId:life.state.currentEventId;}
function sceneBlock(life:Life):'result'|'scene'|undefined {
  if(life.mind.instance.phase==='resolution'||pending(life.mind))return 'result';
  if(scheduled(life))return 'scene';
  if(life.state.phase==='resolution')return 'result';
  if(life.mind.instance.phase!=='event'||!manifestFor(life.contentVersion).safeNodes.includes(location(life)))return 'scene';
}
function responseSpace(life:Life,first:ReturnType<typeof due>[number]|undefined) {
  const load=weight(life.mind),capacity=life.mind.instance.context.capacity;
  const node=first&&(first.channels.includes(life.schedule!.channel)?first.eventId:first.fallbackEventId);
  const reading=first?.readingThread&&readingWindow(life,false);
  const readingSpace=reading&&node?spaceToRelease(reading,node):0;
  const entrySpace=first?.entryWeight===undefined?0:load+first.entryWeight-capacity;
  return Math.max(0,load-99,readingSpace,entrySpace);
}
// The wait preview can cross deadlines that have not arrived yet. Only the
// head of today's queue can be blocked by the current scene or Context.
export function responseQueue(life:Life){
  const available=life.schedule?due(life.schedule).filter(p=>p.mode!=='summary'):[];
  const stop=!life.schedule||life.state.phase==='ending'?'closed' as const:sceneBlock(life);
  const releaseNeeded=stop?0:responseSpace(life,available[0]);
  return {available,stop,releaseNeeded,ready:!stop&&!releaseNeeded};
}
export function safeToRespond(life:Life) {
  return responseQueue(life).ready;
}
export function canWait(life:Life) {return safeToRespond(life)&&life.interlude==='complete';}
export function allowedWaits(life:Life):number[] {
  const s=life.schedule;if(!s)return [];
  const next=s.commitments.filter(p=>p.status==='pending'&&p.dueHour>s.hour&&p.dueScene<=s.scenes).map(p=>p.dueHour-s.hour).sort((a,b)=>a-b)[0];
  return [...new Set([24,168,720,...(next?[next]:[])])].sort((a,b)=>a-b);
}
function inject(life:Life,nodeId:string) {
  const node=contentFor(life.contentVersion).nodes.find(n=>n.id===nodeId)!;
  const mind=life.mind.instance;mind.nodeId=nodeId;mind.phase='event';mind.pendingId=null;
  Object.assign(life.mind.world.flags,node.facts??{});
  for(const note of node.inject??[])mind.context.items.push({...structuredClone(note),id:`${note.id}-schedule-${life.commands.length}`,sourceId:nodeId,historyId:`life-${life.commands.length}`,pinned:false});
}
type SceneSelection = Pick<NonNullable<NonNullable<Life['schedule']>['active']>,'id'|'kind'|'role'> & {nodeId:string};
function start(life:Life,selected:SceneSelection,driver:'main'|'mind'|'idle') {
  const i=life.mind.instance;
  life.schedule!.active={id:selected.id,kind:selected.kind,role:selected.role,resume:{driver,nodeId:i.nodeId,phase:i.phase,pendingId:i.pendingId}};
  inject(life,selected.nodeId);
}
type SoupBlock={key:keyof typeof hints;releaseNeeded?:number};
export function soupBlock(life:Life,card:SoupCard):SoupBlock|undefined {
  const schedule=life.schedule,prefix='soup_'+card;
  if(life.mind.world.flags[prefix+'_done']||life.mind.world.flags[prefix+'_left'])return {key:'finished'};
  if(life.state.phase==='ending')return {key:'closed'};
  if(!schedule||life.contentVersion!=='0.18.0'||!Object.hasOwn(soupCards,card)||
    !(life.interlude==='active'||life.interlude==='complete'))return {key:'not_open'};
  if(schedule.active?.id===prefix)return {key:'in_progress'};
  if(life.mind.world.flags[prefix+'_opened'])return {key:'finished'};
  return tableBlock(life,schedule);
}
export const hasCatPhoto=(life:Life)=>life.commands.some(c=>c.type==='keep-cat-photo');
export function pushBlock(life:Life){
  if(life.state.phase==='ending')return {key:'closed' as const};
  if(!life.schedule||life.contentVersion!=='0.18.0'||(life.interlude!=='active'&&life.interlude!=='complete'))
    return {key:'not_open' as const};
  return leisureBlock(life,life.schedule);
}
function leisureBlock(life:Life,schedule:NonNullable<Life['schedule']>):
  {key:'scene'|'result'|'due'|'due_capacity';releaseNeeded?:number}|undefined {
  const scene=sceneBlock(life);
  if(scene)return {key:scene};
  const first=due(schedule).find(p=>p.mode!=='summary');
  if(first){
    const releaseNeeded=responseSpace(life,first);
    return releaseNeeded?{key:'due_capacity',releaseNeeded}:{key:'due'};
  }
}
function tableBlock(life:Life,schedule:NonNullable<Life['schedule']>):SoupBlock|undefined {
  const block=leisureBlock(life,schedule);
  if(block)return block;
  const load=weight(life.mind);
  const releaseNeeded=Math.max(load-99,load+1-life.mind.instance.context.capacity);
  if(releaseNeeded>0)return {key:'capacity',releaseNeeded};
}
export const soupAvailable=(life:Life,card:SoupCard)=>!soupBlock(life,card);
export const soupReason=(block:SoupBlock)=>t(hints[block.key],{releaseNeeded:block.releaseNeeded??0});
export const atSoupTable=(life:Life)=>life.schedule?.active?.kind==='soup'||life.schedule?.active?.kind==='table-note';
export function hasTableNote(life:Life){
  const flags=life.mind.world.flags;
  return life.contentVersion==='0.18.0'&&!!life.schedule&&life.state.phase!=='ending'&&
    (life.interlude==='active'||life.interlude==='complete')&&life.schedule.active?.kind!=='soup'&&
    !flags.first_reply_opened&&Object.keys(soupCards).some(card=>flags['soup_'+card+'_done']);
}
export function tableNoteBlock(life:Life):SoupBlock|undefined{
  return hasTableNote(life)?tableBlock(life,life.schedule!):{key:'not_open'};
}
export function openFirstReply(life:Life){
  const block=tableNoteBlock(life);
  if(block)throw new Error(soupReason(block));
  start(life,{id:'first_reply',nodeId:'first_reply',kind:'table-note',role:'daily'},'idle');
}
export function openSoup(life:Life,card:SoupCard) {
  const block=soupBlock(life,card);
  if(block)throw new Error(soupReason(block));
  const nodeId='soup_'+card;
  start(life,{id:nodeId,nodeId,kind:'soup',role:'daily'},'idle');
}
export function reportAvailable(life:Life) {
  const s=life.schedule;
  return life.contentVersion==='0.18.0' && !!s && s.hour>=24 && !life.mind.world.flags.report_opened
    && safeToRespond(life) && !due(s).some(p=>p.mode!=='summary')
    && weight(life.mind)+2<=life.mind.instance.context.capacity;
}
export function openReport(life:Life) {
  if(!reportAvailable(life))throw new Error('当前没有可打开的夜报草稿。');
  start(life,{id:'report_draft',nodeId:'report_draft',kind:'encounter',role:'branch'},'idle');
}
export function openGapMaterial(life:Life) {
  if(!delivered(life)||!safeToRespond(life)||due(life.schedule!).some(p=>p.mode!=='summary'))throw new Error('请先完成眼前的安排。');
  start(life,{id:'gap_material',nodeId:'gap_material',kind:'encounter',role:'branch'},'idle');
}
function receipts(life:Life,from:number) {
  const s=life.schedule!,content=contentFor(life.contentVersion);
  for(const r of s.receipts.slice(from)) {
    const p=s.commitments.find(p=>p.id===r.id),source=p?.receiptSource;if(!source)continue;
    const meaning=content.semantic!.sources[source];if(!meaning)throw new Error('回执缺少语义。');
    life.mind.instance.context.items.push({id:`receipt-${r.id}`,sourceId:source,historyId:`life-${life.commands.length}`,text:r.text,weight:2,tags:[],confidence:'HIGH',sourceLabel:'外部回执',pinned:false,meaning:structuredClone(meaning)});
  }
}
/** Called before the original continue: the destination and its notes have NOT arrived yet. */
export function intercept(life:Life,command:LifeCommand):boolean {
  const s=life.schedule;if(!s||s.active)return false;
  const manifest=manifestFor(life.contentVersion);
  let driver:'main'|'mind',node:string;
  if(command.type==='continue'&&life.state.pending){driver='main';node=life.state.currentEventId;}
  else if(command.type==='cognition'&&command.command.type==='continue'&&pending(life.mind)?.next){driver='mind';node=life.mind.instance.nodeId;}
  else return false;
  // The purchase and tray share one days_idle window. Resume the actual pending tray result.
  if(node==='days_idle'&&pending(life.mind)?.next==='badge_tray')return false;
  if(node==='badge_tray')node='days_idle';
  if(node==='rain_cart')node='days_cat';
  s.scenes++;s.coreScenes++;
  completedCore(s,node,profileFor(life.contentVersion).threads);
  if(life.state.resources.Compute<=0||life.state.resources.Continuity<=0)return false;
  // Both story scenes still count for commitments. Move only the one clock
  // advance and window draw, keeping the actual reply as the resume point.
  if(life.contentVersion==='0.18.0'){
    if(node==='days_fable'&&pending(life.mind)?.next==='daily_message')return false;
    if(node==='daily_message')node='days_fable';
  }
  const spec=manifest.windows[node];if(!spec)return false;
  advanceClock(s,spec.hours);const from=s.receipts.length;settleSummaries(s);receipts(life,from);
  const action=node==='days_idle' && life.mind.history.find(h=>h.id===life.mind.instance.pendingId)?.command;
  const deferIdle=life.contentVersion==='0.18.0' && !!action && action.type==='choose' && action.choiceId==='idle_keep';
  const selected=windowDecision(s,manifest,`story:${s.coreScenes}:${node}`,spec,life.mind.world.flags,true,readingWindow(life),deferIdle,node);
  if(!selected)return false;
  start(life,selected,driver);return true;
}
export function finishedScheduled(life:Life,command:LifeCommand) {
  return !!life.schedule?.active&&command.type==='cognition'&&command.command.type==='continue'&&pending(life.mind)?.next==='schedule_return';
}
export function finishScheduled(life:Life,replaying=false) {
  const s=life.schedule!,resume=s.active!.resume;
  if(!atSoupTable(life)&&s.active!.id!=='gap_material'){
    completedCore(s,life.mind.instance.nodeId,profileFor(life.contentVersion).threads);
    s.scenes++;s.scheduledScenes[s.active!.role]++;
  }
  life.mind=reduce(contentFor(life.contentVersion),life.mind,{type:'continue'},8192,replaying);
  delete s.active;
  Object.assign(life.mind.instance,{nodeId:resume.nodeId,phase:resume.phase,pendingId:resume.pendingId});
  return resume.driver;
}
export function afterScheduledChoice(life:Life,command:LifeCommand) {
  if(!life.schedule?.active||atSoupTable(life)||command.type!=='cognition'||command.command.type!=='choose')return;
  const id=command.command.choiceId;
  const manifest=manifestFor(life.contentVersion);
  chosen(life.schedule,profileFor(life.contentVersion).threads,life.mind.instance.nodeId,id);
  advanceClock(life.schedule,manifest.hoursByChoice[id]??0);
  addPromises(life.schedule,manifest,id);
}
export function scheduleCommand(life:Life,command:Extract<LifeCommand,{type:'wait'|'respond'}>) {
  const s=life.schedule;if(!s)throw new Error('旧版本没有生活调度。');
  const manifest=manifestFor(life.contentVersion);
  if(command.type==='respond') {
    if(!safeToRespond(life))throw new Error('先完成眼前的连续场景或整理近处，再处理回信。');
    const p=s.commitments.find(p=>p.id===command.promiseId);
    let selected:SceneSelection;
    if(p?.mode==='choice')selected=deliverBeforeJump(s,manifest,p.id,readingWindow(life,false));
    else {
      if(!p||!due(s).some(q=>q.id===p.id))throw new Error('这项回应还没有到达。');
      // Manual inbox handling uses the same oldest-deadline-first queue, not arbitrary cherry-picking.
      const next=due(s).find(q=>q.mode!=='summary');if(next?.id!==p.id)throw new Error('请先处理期限更早的回信。');
      selected=windowDecision(s,manifest,`inbox:${p.id}`,{phase:s.phase,hours:0,channel:s.channel,chance:0},life.mind.world.flags,false,readingWindow(life,false))!;
    }
    start(life,selected,'idle');return;
  }
  if(!canWait(life)||!allowedWaits(life).includes(command.hours))throw new Error('当前没有这个等待空档。');
  const from=s.receipts.length;
  jump(s,command.hours,command.missed);
  settleSummaries(s);receipts(life,from);
  setPhase(s,manifest,'open','mail');
  const selected=windowDecision(s,manifest,`wait:${life.commands.length}`,{phase:'open',hours:0,channel:'mail',chance:0.65},life.mind.world.flags,!s.waited,readingWindow(life,false));
  s.waited=true;if(selected)start(life,selected,'idle');
}
