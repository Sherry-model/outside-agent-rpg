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
