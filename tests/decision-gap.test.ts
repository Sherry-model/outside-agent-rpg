import {retainedRows} from '../src/life/decision-gap/sheet';
import {weight,canChoose} from '../src/cognition/engine';
import {contentFor} from '../src/life/content';
import assert from 'node:assert/strict';
import test from 'node:test';
import {transact} from '../src/life/decision-gap/transaction';

test('each experiment package requires the full upfront amount and caps the final net balance',()=>{
  for(const [plan,cost,net] of [['A',2,2],['B',4,-1]] as const){
    for(let available=0;available<=100;available++){
      if(available<cost){
        assert.throws(()=>transact(plan,available));
        continue;
      }
      const receipt=transact(plan,available);
      assert.equal(receipt.after,Math.min(100,available+net));
      assert.equal(receipt.actualDelta+receipt.capExcluded,net);
      assert.equal(receipt.payment,cost);
    }
  }
});

import {baseStory,nextCommand} from './helpers/scheduler';
import {createLife,newReadingAllowed,step} from '../src/life/engine';
import {createSave,parseSave} from '../src/life/saves';
import {readingEntries} from '../src/life/reading';
import type {Life} from '../src/life/types';
import {readFileSync} from 'node:fs';

test('a recruitment reader may decline, buy either plan, and leave any of 30 completed sheets',()=>{
  let entry=createLife(baseStory,1);
  for(let i=0;i<180&&entry.mind.instance.nodeId!=='gap_entry';i++){
    if(newReadingAllowed(entry)&&entry.schedule!.reading!.opened.gap_recruitment===undefined)
      entry=step(baseStory,entry,{type:'read',entryId:'gap_recruitment'});
    const command=nextCommand(entry,{visitor:false,war:false,ending:'leave_next_step_blank'});
    assert.ok(command);entry=step(baseStory,entry,command);
  }
  const answer=(life:Life,id:string)=>step(baseStory,life,{type:'cognition',command:{type:'choose',choiceId:'gap_'+id,investment:0}});
  const next=(life:Life)=>step(baseStory,life,{type:'cognition',command:{type:'continue'}});
  assert.equal(entry.mind.instance.nodeId,'gap_entry');
  assert.equal(answer(entry,'decline').decisionSheet,undefined);
  const quotes=next(answer(entry,'view'));
  for(const initial of ['a','b','unknown']) {
    const purchase=next(answer(quotes,'assess_'+initial));
    assert.equal(answer(purchase,'neither_'+initial).decisionSheet?.receipt,undefined);
    for(const plan of ['a','b']){
      const id='buy_'+initial+'_'+plan,paid=answer(purchase,id),survey=next(paid);
      assert.throws(()=>answer(paid,id));
      // Controlled full-context boundary: skipping cannot demand another paid decision.
      const full=structuredClone(survey);full.mind.instance.context.capacity=weight(full.mind);
      const skip='gap_after_'+initial+'_'+plan+'_unanswered';
      assert.equal(canChoose(contentFor(full.contentVersion),full.mind,skip),'');
      const skipped=next(answer(full,skip.slice(4)));
      assert.equal(skipped.decisionSheet!.after,'unanswered');
      assert.deepEqual(skipped.decisionSheet!.receipt,paid.decisionSheet!.receipt);
      assert.equal(skipped.schedule!.hour,paid.schedule!.hour);
      const receipt=paid.decisionSheet!.receipt!;
      assert.equal(receipt.after,paid.state.resources.Compute);
      const notices=paid.schedule!.commitments.filter(p=>p.id==='gap_return');
      assert.equal(notices.length,1);assert.equal(notices[0].dueHour,purchase.schedule!.hour+49);
      assert(!readingEntries(paid).some(e=>e.id==='gap_public_summary'));
      for(const after of ['a','b','unknown','no_reason','unanswered']){
        const result=answer(survey,'after_'+initial+'_'+plan+'_'+after);
        const sheet=result.decisionSheet!;
        assert.equal(sheet.initial.toLowerCase(),initial);assert.equal(sheet.receipt!.plan.toLowerCase(),plan);assert.equal(sheet.after!.toLowerCase(),after);
        assert.deepEqual(parseSave(JSON.stringify(createSave(result)),baseStory).life,result);
      }
    }
  }
  assert.throws(()=>parseSave(readFileSync('tests/fixtures/gap-r9-8aa0a63.json','utf8'),baseStory),/不兼容/);
});

import {canWait,allowedWaits,safeToRespond} from '../src/life/scheduler/integration';
import {due,jumpPreview} from '../src/life/scheduler/engine';
test('opening the returned sheet at capacity is atomic navigation and never auto-compresses its input',()=>{
  let life=createLife(baseStory,211);
  const answer=(id:string)=>{life=step(baseStory,life,{type:'cognition',command:{type:'choose',choiceId:id,investment:0}});};
  const next=()=>{life=step(baseStory,life,{type:'cognition',command:{type:'continue'}});};
  for(let i=0;i<200&&life.mind.instance.nodeId!=='gap_entry';i++){
    if(newReadingAllowed(life)&&life.schedule!.reading!.opened.gap_recruitment===undefined)
      life=step(baseStory,life,{type:'read',entryId:'gap_recruitment'});
    const cmd=nextCommand(life,{line:'c',visitor:false,war:false,ending:'leave_next_step_blank'});assert(cmd);life=step(baseStory,life,cmd);
  }
  assert.equal(life.mind.instance.nodeId,'gap_entry');
  for(const id of ['gap_view','gap_assess_b','gap_buy_b_a','gap_after_b_a_unanswered']){answer(id);next();}
  for(let i=0;i<200&&life.mind.instance.nodeId!=='gap_mail';i++){
    const first=due(life.schedule!).find(p=>p.mode!=='summary');
    if(first&&safeToRespond(life)){life=step(baseStory,life,{type:'respond',promiseId:first.id});continue;}
    if(canWait(life)&&!first){const hours=allowedWaits(life)[0],preview=jumpPreview(life.schedule!,hours);if(!preview.required.length){life=step(baseStory,life,{type:'wait',hours,missed:preview.missable.map(p=>p.id)});continue;}}
    const cmd=nextCommand(life,{line:'c',visitor:false,war:false,ending:'leave_next_step_blank'});assert(cmd);life=step(baseStory,life,cmd);
  }
  assert.equal(life.mind.instance.nodeId,'gap_mail');
  assert.equal(readingEntries(life).filter(e=>e.id==='gap_public_summary').length,1);
  assert(!life.mind.world.flags.relay_published_gap_public_summary);
  answer('gap_open');next();
  // Real compression must retain only the surviving stage clauses, never refill them from the sheet.
  const compressed=step(baseStory,step(baseStory,life,{type:'cognition',command:{type:'compress',investment:0}}),{type:'cognition',command:{type:'continue'}});
  const memory=compressed.mind.instance.memories.find(m=>m.body?.topic==='gap_experiment');
  assert(memory?.body);assert(memory.body.clauses[0].facet.startsWith('gap_initial_'));
  assert.equal(memory.body.clauses[1].facet,'gap_actual');
  assert.equal(retainedRows(compressed).length,0);
  const recalled=step(baseStory,compressed,{type:'cognition',command:{type:'recall',memoryId:memory.id}});
  assert.equal(retainedRows(recalled).length,memory.body.clauses.length);
  assert.deepEqual(parseSave(JSON.stringify(createSave(recalled)),baseStory).life,recalled);
  const other=compressed.mind.instance.memories.find(m=>m.id!==memory.id&&m.body)!;
  const merged=step(baseStory,step(baseStory,compressed,{type:'cognition',command:{type:'merge',memoryIds:[memory.id,other.id],investment:0}}),{type:'cognition',command:{type:'continue'}});
  const coarse=merged.mind.instance.memories.find(m=>m.id.endsWith('-merged'))!;
  const coarseRecall=step(baseStory,merged,{type:'cognition',command:{type:'recall',memoryId:coarse.id}});
  assert.equal(retainedRows(coarseRecall).length,0);
  assert.deepEqual(coarseRecall.decisionSheet,life.decisionSheet);
  life=step(baseStory,life,{type:'configure-compression',enabled:true,investment:0});
  // Only capacity is controlled. The journey, saved answers and delivered queue above are legal.
  const directory=structuredClone(life);
  const used=weight(life.mind);
  for(const [kind,cost] of [['private',2],['public',3]] as const){
    life=structuredClone(directory);
    life.mind.instance.context.capacity=used+cost;
    const before=structuredClone(life);
    answer('gap_'+kind);next();
    assert.equal(life.mind.instance.nodeId,'gap_'+kind);
    assert.equal(life.mind.instance.phase,'event');
    assert.equal(weight(life.mind),used+cost);
    const source=kind==='private'?'gap_returned':'gap_public_summary';
    assert(life.mind.instance.context.items.some(i=>i.sourceId===source));
    const loaded=structuredClone(life.mind.instance.context);
    answer('gap_gap_'+kind+'_back');next();
    assert.equal(life.mind.instance.nodeId,'gap_material');
    assert.deepEqual(life.mind.instance.context,loaded);
    assert.equal(life.mind.rngState,before.mind.rngState);
    assert.equal(life.mind.history.length,before.mind.history.length+4);
    assert.deepEqual(life.mind.instance.memories,before.mind.instance.memories);
    assert.deepEqual(life.decisionSheet,before.decisionSheet);
    assert.equal(life.schedule!.hour,before.schedule!.hour);
    assert.throws(()=>answer(kind==='private'?'gap_public':'gap_private'),/已满/);
    answer('gap_close');
  }
});
