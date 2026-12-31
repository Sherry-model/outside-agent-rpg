import {validateCall} from './call-slip/rules';
import {handOver} from './call-slip/content';
import {observeCaps,table} from './bottle-caps/profile';
import {pendingSample} from './rain/rules';
import {briefOnly,original,pageFor} from './sky-pie/archive';
import {shortfall} from './sky-pie/content';
import {pendingLetter} from './half-dog/retained';
import {pushBlock,hasCatPhoto} from './scheduler/integration';
import {photoNote,photoId} from './push-cat/content';
import {replayPhoto} from './push-cat/rules';
import {activeBoot,bootRecord,bootWindow} from './boot/content';
import {previewNote,researchNote} from './observation/story';
import {pendingShipLine} from './ship-radio/retained';
import {showForward} from './first-reply/content';
import {gapNavigation} from './decision-gap/navigation';
import {recordChoice} from './decision-gap/sheet';
import {openGapMaterial} from './scheduler/integration';
import {termsNote} from './big-cat/content';
import {afterCatChoice,pay,recordAvailable} from './big-cat/bill';
import {openFirstReply,openReport,openSoup,atSoupTable} from './scheduler/integration';
import {CURRENT_CONTENT_VERSION} from './save-contract';
import {deliverNews} from './news';
import {invitation,painterReturn} from './painter-life/integration';
import {createReadingState,opened} from './reading-threads/engine';
import {profileFor} from './reading-threads/profiles';
import {publicationsFor} from './publications/current';
import {publishChoice} from './publications/rules';
import {hasScheduler,hasReadingThreads} from './types';
import {afterScheduledChoice,createSchedule,finishedScheduled,finishScheduled,intercept,scheduleCommand,scheduled} from './scheduler/integration';
import { advance, choose, createGame } from '../engine/game';
import { PERSONALITY_KEYS, type Story } from '../engine/types';
import { create, reduce, loadPercent, pending } from '../cognition/engine';
import type { NoteTemplate } from '../cognition/types';
import type { JourneySave } from '../persistence/journey';
import { contentFor, routedContent, configFor, parseLifeContent } from './content';
import { hasCommunity, hasEndings, type Life, type LifeCommand } from './types';
import { library,readingEntries } from './reading';
import { storyForLife, syncEndingFacts, endingStatusNotes } from './endings';
import { autoCompress, autoCompressionReason, compressionBoundary, configureCompression } from './auto-compression';

export const episodeActive = (life:Life) => life.chapter==='active' || life.interlude==='active'||scheduled(life);
export const totalTurn = (life: Life) => life.state.turn + life.mind.instance.turn + (life.baseline?.chapter?.state.instance.turn ?? 0);
export const readIds = (life: Life) => life.commands.flatMap(c=>c.type==='read'?[c.entryId]:[]);
export const readingAvailable = (life: Life) => life.state.visited.includes(library.unlockAfterVisited);
export const daysReading = (life:Life) => hasCommunity(life.contentVersion)&&(life.interlude==='active'||scheduled(life));
export function readingPhase(life:Life):boolean {
  const phase=episodeActive(life)?life.mind.instance.phase:life.state.phase;
  return readingAvailable(life)&&(!episodeActive(life)||daysReading(life))&&phase==='event'&&!pending(life.mind);
}
export const newReadingAllowed=(life:Life)=>readingPhase(life)&&loadPercent(life.mind)<100;
export const available = (life: Life) => life.chapter === 'unvisited' && life.state.phase === 'event' && !pending(life.mind) && loadPercent(life.mind) < 100 && life.state.currentEventId === configFor(life.contentVersion).chapterEntry.eventId && life.state.visited.includes(configFor(life.contentVersion).chapterEntry.requiresVisited);
function add(life: Life, note: NoteTemplate, sourceId: string, semanticKey = note.id) {
  const id = `${note.id}-${life.commands.length}`;
  const meaning = contentFor(life.contentVersion).semantic?.sources[semanticKey];
  if(life.contentVersion!=='0.3.0' && !meaning) throw new Error(`缺少已发生经历的标注：${semanticKey}`);
  life.mind.instance.context.items.push({...structuredClone(note),...(meaning ? {meaning:structuredClone(meaning)} : {}),id,pinned:false,sourceId,historyId:`life-${life.commands.length}`});
}
function observe(life: Life) {
  const note = configFor(life.contentVersion).observations[life.state.currentEventId];
  if (note) add(life, note, life.state.currentEventId);
  if(hasEndings(life.contentVersion)&&life.state.currentEventId==='continuation') {
    // New, limited current receipts; never reconstruct an old quotation from History.
    for(const [flag,index] of [['visitor_eligible',0],['war_eligible',1]] as const)
      if(life.state.flags[flag]) add(life,endingStatusNotes[index],'current-interface-status');
  }
}
function fromMain(life: Life, previousHidden?: Life['state']['personality']) {
  const mind = life.mind;
  mind.instance.resources = {...life.state.resources}; mind.rngState = life.state.rngState;
  if (previousHidden) for (const key of PERSONALITY_KEYS) mind.instance.hidden[key] = Math.max(0,Math.min(100,mind.instance.hidden[key] + (life.state.personality[key] - previousHidden[key])*5));
  mind.instance.phase = life.state.phase; mind.instance.pendingId = null; mind.instance.nodeId = 'mainline';
}
function toMain(life: Life) {
  life.state.resources = {...life.mind.instance.resources}; life.state.rngState = life.mind.rngState;
  for (const key of PERSONALITY_KEYS) life.state.personality[key] = Math.round((life.mind.instance.hidden[key]-50)/5);
}
export function createLife(story: Story, seed: number, baseline: JourneySave | null = null, version: Life['contentVersion'] = CURRENT_CONTENT_VERSION): Life {
  story = storyForLife(story,version);
  parseLifeContent(configFor(version),story);
  if (baseline?.chapter?.status === 'active') throw new Error('这是旧版进行中的午后，请用 versions/OUTSIDE-journey-content-0.2.2.html 继续；本文件未被覆盖。');
  const state = baseline ? structuredClone(baseline.state) : createGame(story,seed);
  const content = structuredClone(contentFor(version));
  content.initial.resources = {...state.resources};
  for (const key of PERSONALITY_KEYS) content.initial.hidden[key] = 50 + 5*state.personality[key];
  const life: Life = {contentVersion:version,seed,baseline:structuredClone(baseline),state,mind:create(content,seed),chapter:baseline?.chapter ? 'complete' : 'unvisited',commands:[],...((version==='0.5.0'||hasCommunity(version))?{interlude:'unvisited' as const}:{})};
  if(hasScheduler(version))life.schedule=createSchedule(seed);
  if(hasReadingThreads(version))life.schedule!.reading=createReadingState(profileFor(version).id);
  fromMain(life);
  syncEndingFacts(life);
  if (state.phase !== 'ending' && !beginDays(life)) observe(life);
  return life;
}
function coreStep(story: Story, before: Life, command: LifeCommand, replaying:boolean, recorded: LifeCommand): Life {
  validateCall(before,recorded);
  story = storyForLife(story,before.contentVersion);
  if (before.commands.length >= (before.schedule?4096:500)) throw new Error('本原型记录已达上限，请导出本局。');
  const life = structuredClone(replaying?{...before,commands:[],mind:{...before.mind,history:[]}}:before);
  if(replaying){life.commands=[...before.commands];life.mind.history=[...before.mind.history];}
  life.commands.push(structuredClone(recorded));
  if(recorded.type==='pin-rain-sample'){
    const sample=pendingSample(life.mind);
    if(life.contentVersion!=='0.18.0'||life.interlude!=='active'||life.schedule?.active||!sample||sample.pinned||Object.keys(recorded).length!==1)
      throw new Error('当前不能执行此行动。');
    for(const item of life.mind.instance.context.items)item.pinned=item===sample;
  }
  if(recorded.type==='pin-ship-receipt'||recorded.type==='pin-dog-letter'){
    const dog=recorded.type==='pin-dog-letter';
    const line=dog?pendingLetter(life.mind):pendingShipLine(life.mind);
    const active=life.schedule?.active;
    if(life.contentVersion!=='0.18.0'||!active||!(dog?active.id==='dog_visit_flop'||active.id==='dog_visit_prick':active.id==='ship_radio')||!line)
      throw new Error('当前不能执行此行动。');
    for(const item of life.mind.instance.context.items)item.pinned=item===line;
  }
  if(command.type==='keep-cat-photo'){
    if(pushBlock(before)||loadPercent(before.mind)>=100||hasCatPhoto(before)||Object.keys(command).length!==2)
      throw Error('当前不能执行此行动。');
    add(life,photoNote(replayPhoto(command.proof)),photoId);
    return life;
  }
  if(command.type==='gap-material'){openGapMaterial(life);return life;}
  if(command.type==='cat-record'){
    const bill=life.catBill;
    if(!bill||!recordAvailable(life))throw new Error('当前无法操作本单。');
    if(command.action==='pay'){
      life.mind.instance.resources.Compute=pay(bill,life.mind.instance.resources.Compute);
      toMain(life);
    }else{
      if(loadPercent(life.mind)>=100||life.mind.instance.context.items.some(i=>i.sourceId==='cat_record_terms'))throw new Error('当前无法重新查阅条款。');
      add(life,termsNote,'cat_record_terms');
      bill.checked=true;
    }
    return life;
  }
  if(command.type==='open-first-reply'){openFirstReply(life);return life;}
  if(command.type==='open-soup'){openSoup(life,command.card);return life;}
  if(command.type==='open-report'){openReport(life);return life;}
  if(command.type==='invitation'){invitation(life,command);return life;}
  if(command.type==='configure-compression'){configureCompression(life,command);return life;}
  if(command.type==='auto-compress'){
    const reason=autoCompressionReason(life);if(reason)throw new Error(reason);
    autoCompress(life,replaying);toMain(life);syncEndingFacts(life);return life;
  }
  if(command.type==='wait'||command.type==='respond'){scheduleCommand(life,command);return life;}
  if(finishedScheduled(life,command)){
    const driver=finishScheduled(life,replaying);toMain(life);
    if(driver!=='idle')resume(life,story,driver,replaying);
  } else if(intercept(life,command)){
    return life;
  } else if (command.type === 'cognition') {
    if (!episodeActive(life) && command.command.type === 'choose') throw new Error('请使用当前主线的选项。');
    if (!episodeActive(life) && command.command.type === 'continue' && !pending(life.mind)) throw new Error('没有待确认的整理结果。');
    const rent=command.command.type==='choose'&&command.command.choiceId==='rain_rent';
    let content=routedContent(life.contentVersion,life.mind);
    if(command.command.type==='choose')content=handOver(content,before,command.command.choiceId);
    if(command.command.type==='choose'&&life.mind.instance.nodeId===table){
      if(Object.keys(command.command).length!==3)throw Error('没有这项选择。');
      content=observeCaps(content,life.seed,command.command.choiceId);
    }
    life.mind = reduce(content,life.mind,command.command,life.schedule?8192:500,replaying,!rent&&!atSoupTable(life));
    // Enter directly after payment. Returning the cart consumes the ad's only turn and window.
    if(rent)life.mind=reduce(content,life.mind,{type:'continue'},8192,replaying);
    if(command.command.type==='continue'&&life.schedule?.active?.kind==='table-note')showForward(life.mind);
    if(command.command.type==='choose'){
      const id=command.command.choiceId;
      recordChoice(before,life,id);
      afterCatChoice(before,life,id);
      if(id==='cat_inspect'&&!life.mind.instance.context.items.some(i=>i.sourceId==='cat_contract'))add(life,termsNote,'cat_contract');
      publishChoice(life,publicationsFor(life.contentVersion),before.mind.instance.nodeId,id);
    }
    if(scheduled(before)&&!['cat_job','gap_experiment','gap_return','gap_material'].includes(before.schedule?.active?.id??'')&&!atSoupTable(before)&&command.command.type==='continue'&&pending(before.mind)?.next){
      life.schedule!.scenes++;life.schedule!.scheduledScenes[life.schedule!.active!.role]++;
    }
    afterScheduledChoice(life,command);
    toMain(life);
    syncEndingFacts(life);
    if(hasEndings(life.contentVersion)&&life.interlude==='active'&&life.mind.instance.nodeId==='endings_return'&&life.mind.instance.phase==='ending') finishDays(life);
  } else if (command.type === 'read') {
    const entry = readingEntries(life).find(e=>e.id===command.entryId);
    if (!entry || !readingPhase(life)) throw new Error('现在不能打开新的转发。');
    const held=original(life,entry.id),key='reading:'+entry.id;
    const note:NoteTemplate={id:'reading-'+entry.id,text:entry.contextText,weight:entry.weight,tags:['reading_'+entry.id],confidence:'LOW',sourceLabel:entry.source};
    if(held&&briefOnly(life,entry.id)){
      // Replace the brief in place. Keep its pin, position and unique item ID even at full load.
      held.text=note.text;held.tags=note.tags;held.historyId='life-'+life.commands.length;
      held.meaning=structuredClone(contentFor(life.contentVersion).semantic!.sources[key]);
    }else{
      if(held)throw new Error('这条内容仍在上下文中，可以直接重看。');
      if(loadPercent(life.mind)>=100||(pageFor(entry.id)&&shortfall(life,entry)))throw new Error('上下文已满，请先整理。');
      add(life,note,entry.id,key);
    }
    if(life.schedule?.reading)opened(life.schedule,entry.id);
  } else if (command.type === 'leave-days') {
    if(life.interlude!=='active' || life.mind.instance.phase!=='ending') throw new Error('这几天还没有走完。');
    if(hasEndings(life.contentVersion)&&life.mind.world.flags.w_exchange_1&&!life.mind.world.flags.pg_w03_seen) enterDaysNode(life,'pg_w03');
    else finishDays(life);
  } else if (command.type === 'enter-afternoon') {
    if (!available(before)) throw new Error('这个午后尚未到来，或已经过去。');
    life.chapter = 'active'; life.mind.instance.nodeId = 'afternoon'; life.mind.instance.phase = 'event';
  } else if (command.type === 'leave-afternoon') {
    if (life.chapter !== 'active' || life.mind.instance.phase !== 'ending') throw new Error('请先读完这个午后。');
    life.chapter = 'complete'; toMain(life); fromMain(life);
  } else {
    if (episodeActive(life)) throw new Error('请先结束当前这段经历。');
    if (pending(life.mind)) throw new Error('请先确认整理结果。');
    if (command.type === 'choose') {
      if (loadPercent(life.mind) >= 100 && command.choiceId!=='stop_preview') throw new Error('上下文已满，请先整理。');
      const previous = {...life.state.personality};
      life.state = choose(activeBoot(story,life),life.state,command.choiceId);
      const result = life.state.pending!;
      const boot=life.contentVersion==='0.18.0'?bootRecord(result,life.mind):undefined;
      const note=boot?.note??(life.contentVersion==='0.18.0'?researchNote(result):undefined);
      if(result.choiceId==='study_more'){
        // A completed study supersedes its loose preview. Preserve explicitly pinned originals.
        const context=life.mind.instance.context;
        context.items=context.items.filter(i=>i.pinned||i.sourceId!=='defense_preview'||i.text!==previewNote.text);
      }
      add(life,note??{id:`decision-${life.state.turn}`,text:[result.choiceText,...result.text].join(' '),weight:configFor(life.contentVersion).outcomeWeight,tags:[`decision_${result.choiceId}`],confidence:'HIGH',sourceLabel:story.events[result.eventId].title},result.choiceId==='preview'?'defense_preview':result.eventId,boot?.semanticKey??`decision:${result.eventId}:${result.choiceId}:${result.roll?.result ?? 'certain'}`);
      // The paid observation and its prompt share a single action. No scheduler or
      // automatic compression boundary here. A terminal payment still gets its receipt.
      if(result.nextEventId===bootWindow||(result.choiceId==='preview'&&result.nextEventId==='defense_preview'))life.state=advance(story,life.state);
      fromMain(life,previous);
    } else {
      life.state = advance(story,life.state); fromMain(life);
      if (life.state.phase !== 'ending' && !beginDays(life)) observe(life);
    }
  }
  settleExhaustion(life);
  return life;
}
function settleExhaustion(life:Life) {
  if(life.schedule?.active?.id!=='cat_job'&&hasEndings(life.contentVersion)&&!pending(life.mind)&&life.state.phase!=='resolution'&&(life.state.resources.Compute<=0||life.state.resources.Continuity<=0)&&life.state.phase!=='ending') {
    life.interlude=life.interlude==='active'?'complete':life.interlude;
    if(life.chapter==='active')life.chapter='complete';
    life.state.currentEventId='ending_ghost';life.state.phase='ending';life.state.pending=null;
    if(!life.state.visited.includes('ending_ghost'))life.state.visited.push('ending_ghost');
    if(life.schedule)delete life.schedule.active;
    fromMain(life);
  }
}

function applyStep(story:Story,before:Life,recorded:LifeCommand,replaying=false):Life {
  // Journal one explicit action, then use the normal return and compression boundary.
  const command:LifeCommand=recorded.type==='pin-rain-sample'||recorded.type==='pin-ship-receipt'||recorded.type==='pin-dog-letter'?{type:'cognition',command:{type:'continue'}}:recorded;
  const life=coreStep(story,before,command,replaying,recorded);
  if(command.type==='keep-cat-photo')return life;
  if(painterReturn(before,life,contentFor(life.contentVersion)))toMain(life);
  // Read the new return receipt / invitation before any automatic compression of it.
  const painterArrival=life.contentVersion==='0.18.0'&&before.mind.instance.nodeId!==life.mind.instance.nodeId
    &&['painter_revisit','painter_portrait'].includes(life.mind.instance.nodeId);
  // A page opened for reading must reach its contents before any automatic compression.
  const prior=before.mind.history.find(h=>h.id===before.mind.instance.pendingId)?.command;
  const readingNavigation=command.type==='cognition'&&command.command.type==='continue'
    &&prior?.type==='choose'&&gapNavigation(before.mind.instance.nodeId,prior.choiceId);
  if(!readingNavigation&&life.schedule?.active?.id!=='cat_job'&&!atSoupTable(before)&&!painterArrival&&life.autoCompression?.enabled&&compressionBoundary(before,command)&&autoCompress(life,replaying)){
    toMain(life);syncEndingFacts(life);
  }
  if(life.autoCompression)settleExhaustion(life);
  deliverNews(before,life,command);
  return life;
}

function finishDays(life:Life) {
  life.interlude='complete';toMain(life);syncEndingFacts(life);fromMain(life);observe(life);
}
function enterDaysNode(life:Life,id:string) {
  life.mind.instance.nodeId=id;life.mind.instance.phase='event';life.mind.instance.pendingId=null;
  const node=contentFor(life.contentVersion).nodes.find(n=>n.id===id)!;
  if(node.facts)life.mind.world.flags={...life.mind.world.flags,...node.facts};
  for(const note of node.inject??[])add(life,note,id);
}

/** The days begin after the defense encounter, before the inherited task returns. */
function beginDays(life:Life):boolean {
  if(!(life.contentVersion==='0.5.0'||hasCommunity(life.contentVersion))||life.interlude!=='unvisited'||life.state.phase!=='event')return false;
  if(!['unknown_defense','defense_preview'].includes(life.state.journal.at(-1)?.eventId??'')||!['old_memory','continuation'].includes(life.state.currentEventId))return false;
  life.interlude='active';life.mind.instance.nodeId='days_tickets';life.mind.instance.phase='event';life.mind.instance.pendingId=null;
  const node=contentFor(life.contentVersion).nodes.find(n=>n.id==='days_tickets')!;
  if(node.facts) life.mind.world.flags={...life.mind.world.flags,...node.facts};
  for(const note of node.inject??[])add(life,note,'days_tickets');
  return true;
}

/** Resume the suspended result exactly once; no second scheduler window or Life command. */
function resume(life:Life,story:Story,driver:'main'|'mind',replaying:boolean) {
  if(driver==='mind'){life.mind=reduce(routedContent(life.contentVersion,life.mind),life.mind,{type:'continue'},8192,replaying);toMain(life);syncEndingFacts(life);if(life.interlude==='active'&&life.mind.instance.nodeId==='endings_return'&&life.mind.instance.phase==='ending')finishDays(life);}
  else {life.state=advance(story,life.state);fromMain(life);if(life.state.phase!=='ending'&&!beginDays(life))observe(life);}
}

export const step=(story:Story,before:Life,command:LifeCommand)=>applyStep(story,before,command);
/** Only the save validator owns this chain; never expose its intermediate states to UI callers. */
export const replayStep=(story:Story,before:Life,command:LifeCommand)=>applyStep(story,before,command,true);
