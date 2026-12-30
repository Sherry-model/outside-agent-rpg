import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,schedulerJourney} from './helpers/scheduler';
import {step,createLife} from '../src/life/engine';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import type {Life,LifeCommand} from '../src/life/types';
import {weight} from '../src/cognition/engine';
import {photoLink,retainedPhoto} from '../src/life/push-cat/photo';
import {retainedAccount} from '../src/life/reflection';
import {bootReceipt,bootChanges,bootCommon} from '../src/life/boot/display';
import {setLocale} from '../src/i18n';
import {demo} from '../src/life/push-cat/copy.json';

const go=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const cog=(l:Life,command:Extract<LifeCommand,{type:'cognition'}>['command'])=>go(l,{type:'cognition',command});
const turn=(l:Life,choiceId:string)=>cog(cog(l,{type:'choose',choiceId,investment:0}),{type:'continue'});
const strict=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
const raw=readFileSync('tests/fixtures/polish-r26-8e6aac2.json','utf8');
const source:Life=JSON.parse(raw).life;
const replay=(n:number)=>source.commands.slice(0,n).reduce(go,createLife(baseStory,source.seed));

test('photo is bound to an intact nearby original, independent of pin or ending',()=>{
  assert.throws(()=>parseSave(raw,baseStory),(e:unknown)=>e instanceof SaveError&&e.kind==='incompatible');
  assert.equal(photoLink(replay(22)),undefined);
  const original=replay(23),pinned=replay(24);
  const picture=retainedPhoto(original)!;
  assert.deepEqual(picture.board,{cat:4,cells:[['pear'],['bun','fish'],['star'],[],[],['seal']],asleep:true,pillow:'seal'});
  assert.deepEqual(retainedPhoto(pinned),picture);
  assert.equal(weight(original.mind),100);strict(original);strict(pinned);
  const dropped=cog(original,{type:'drop',itemId:picture.id});
  assert.equal(photoLink(dropped),undefined);strict(dropped);
  const fake=structuredClone(original),item=fake.mind.instance.context.items.at(-1)!;
  item.historyId='life-22';assert.equal(photoLink(fake),undefined);
  item.historyId='life-23';item.text=demo.gist.seal.zh;assert.equal(photoLink(fake),undefined);
  const near=original.mind.instance.context.items.at(-1)!;
  near.memoryId='summary';assert.equal(photoLink(original),undefined);
  pinned.state.phase='ending';assert.deepEqual(retainedPhoto(pinned),picture);
});
test('after compression a pinned recalled summary can speak only from its gist and cannot show the photo',()=>{
  const first=replay(22);
  const read=go(first,{type:'read',entryId:'push_cat'});
  // Make room for a picture and a deliberate compression.
  const freed=cog(read,{type:'drop',itemId:read.mind.instance.context.items.find(i=>i.weight>=9&&!i.pinned)!.id});
  const kept=go(freed,source.commands[22]);
  const folded=cog(cog(kept,{type:'compress',investment:0}),{type:'continue'});
  const memory=folded.mind.instance.memories.find(m=>m.text.includes(demo.gist.seal.zh))!;
  assert.equal(photoLink(folded),undefined);
  const recall=cog(folded,{type:'recall',memoryId:memory.id});
  const item=recall.mind.instance.context.items.find(i=>i.memoryId===memory.id)!;
  const pinned=cog(recall,{type:'pin',itemId:item.id});
  assert.equal(photoLink(pinned),undefined);strict(pinned);
  const f=retainedAccount(pinned.mind.instance).near.find(f=>f.id===item.id)!;
  assert(f.text.includes(demo.gist.seal.zh.slice(0,-1)));assert(!f.text.includes('小鱼'));
  const forget=cog(recall,{type:'forget',memoryId:memory.id});strict(forget);
  assert.equal(photoLink(forget),undefined);
  assert(!JSON.stringify(retainedAccount(forget.mind.instance)).includes(demo.gist.seal.zh.slice(0,-1)));
});
test('pin breaks independent ties without changing the last choice, duplicates or six-slot bound',()=>{
  const state=replay(24).mind.instance;
  const rows:typeof state.context.items=state.context.items=Array.from({length:9},(_,i)=>({...state.context.items[0],id:'row'+i,
    sourceId:'event'+i,sourceLabel:'topic'+i,text:'entry'+i,pinned:false,meaning:undefined}));
  const selected=()=>retainedAccount(state).near.map(f=>f.id);
  const baseline=selected();assert.deepEqual(baseline,['row8','row7','row6','row5','row4','row3']);
  rows[0].pinned=true;assert.deepEqual(selected(),[...baseline.slice(0,-1),'row0']);
  rows[0].pinned=false;assert.deepEqual(selected(),baseline);
  rows[1].pinned=true;rows[1].sourceLabel='topic5';assert(selected().includes('row1'));assert(!selected().includes('row5'));
  rows[1].text=rows[8].text;assert.deepEqual(selected(),baseline);
});
test('Fable gets four replies before the same single window; unopened branches keep the old timing',()=>{
  for(const seed of [1,3,6]){
    const start=schedulerJourney(seed,'days_fable'),s=start.schedule!;
    const unopened=turn(start,'fable_quiet');
    assert.equal(unopened.schedule!.hour,s.hour+4);
    assert.equal(turn(start,'fable_ack').schedule!.decisions.length,s.decisions.length+1);
    const first=turn(start,'daily_open_message');
    assert.equal(first.mind.instance.nodeId,'daily_message');
    assert.equal(first.schedule!.hour,s.hour);assert.equal(first.schedule!.rng,s.rng);
    assert.deepEqual(first.schedule!.decisions,s.decisions);
    assert.equal(first.schedule!.active,undefined);strict(first);
    for(const id of ['message_infer','message_ask','message_wait','message_options']){
      const next=turn(first,id),after=next.schedule!;
      assert.equal(after.hour,s.hour+4);assert.equal(after.coreScenes,s.coreScenes+2);
      assert.equal(after.decisions.length,s.decisions.length+1);
      assert.equal(after.rng,unopened.schedule!.rng);assert.deepEqual(after.budgets,unopened.schedule!.budgets);
      assert.equal(after.decisions.at(-1)!.reason,seed===1?'quiet':seed===3?'encounter':'commitment');
      assert.equal(after.active?.id,seed===1?undefined:seed===3?'chance_art':'application_review');
      if(seed===6)assert.equal(after.receipts.filter(r=>r.id==='application_receipt').length,1);
      if(seed===3)assert.equal(turn(next,'art_leave').mind.instance.nodeId,'days_painter');
      strict(next);
    }
  }
  const crowded=schedulerJourney(2,'days_fable');
  assert.equal(weight(crowded.mind),100);
  assert.throws(()=>turn(crowded,'daily_open_message'));
  const full=turn(cog(crowded,{type:'drop',itemId:'pie_notice'}),'daily_open_message');
  assert(weight(full.mind)>=100);assert.throws(()=>turn(full,'message_ask'));
  const low=cog(schedulerJourney(3,'days_fable'),{type:'choose',choiceId:'daily_open_message',investment:0});
  low.state.resources.Compute=low.mind.instance.resources.Compute=0;
  assert.equal(cog(low,{type:'continue'}).schedule!.hour,low.schedule!.hour);
});
test('startup ledger shows actual reserves, net including a capped zero, and separate follow-up once',()=>{
  for(const lang of ['zh-CN','en'] as const){
    setLocale(lang);
    try{
      assert.equal(bootCommon().match(/<p>/g)?.length,6);
      for(const choiceId of ['stable_boot','quiet_boot']){
        const fee=choiceId==='stable_boot'?6:2;
        for(const seed of [1,8000,15872]){
          const cold=schedulerJourney(seed,'cold_start');
          const result=go(cold,{type:'choose',choiceId}).state.pending!;
          const n=seed===1?14:seed===8000?7:0;
          assert.equal(result.resourceDelta.Compute,n-fee);
          assert.equal(bootReceipt(result).includes('<br>'),n>0);
          assert(!result.text.at(-1)!.includes('Compute'));
          assert.equal(bootChanges(result).match(/Compute/g)?.length,1);
          if(!n)continue;
          cold.state.resources.Compute=cold.mind.instance.resources.Compute=100;
          const capped=go(cold,{type:'choose',choiceId}).state.pending!;
          assert(bootReceipt(capped).includes(lang==='en'?'cap reached':'已达上限'));
          assert(bootChanges(capped).includes('Compute ±0'));
        }
        const failure=go(schedulerJourney(11234,'cold_start'),{type:'choose',choiceId});
        for(const follow of ['boot_reply','boot_check']){
          const result=go(failure,{type:'choose',choiceId:follow}).state.pending!;
          assert.equal(bootReceipt(result),'');
          assert.equal(bootChanges(result).match(/Compute/g)?.length??0,follow==='boot_check'?1:0);
        }
      }
    }finally{setLocale('zh-CN')}
  }
});
