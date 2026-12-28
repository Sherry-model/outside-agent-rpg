import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {baseStory,schedulerJourney} from './helpers/scheduler';
import {step} from '../src/life/engine';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import {storyForLife} from '../src/life/endings';
import type {Life,LifeCommand} from '../src/life/types';
import {retainedAccount} from '../src/life/reflection';
import {activeBoot,hasLines} from '../src/life/boot/content';
import {bootHint} from '../src/life/boot/display';
import {cold_start as boot,followup,withoutDetail,outcomes,netFromBeforeBoot as net} from '../src/life/boot/copy.json';
import en from '../src/life/boot/en.json';
import {setLocale,t} from '../src/i18n';
import {memoryCues} from '../src/cognition/guidance';

const act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const pick=(l:Life,choiceId:string)=>act(l,{type:'choose',choiceId});
const next=(l:Life)=>act(l,{type:'continue'});
const cog=(l:Life,command:Extract<LifeCommand,{type:'cognition'}>['command'])=>act(l,{type:'cognition',command});
const cold=(seed=11234,blank=true)=>schedulerJourney(seed,'cold_start',{blank});
const failed=()=>pick(cold(),'stable_boot');
const checkSave=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
const story=storyForLife(baseStory,'0.18.0');
const now=(l:Life)=>activeBoot(story,l).events[l.state.currentEventId];
const account=(l:Life)=>JSON.stringify(retainedAccount(l.mind.instance));
const outcomesBySeed={critical:1,success:8000,failure:11234,fumble:15872};

for(const mode of ['stable_boot','quiet_boot'] as const)for(const blank of [false,true]){
  test('startup fees, one roll and one scheduler boundary: '+mode+' blank='+blank,()=>{
    for(const result of Object.keys(outcomesBySeed) as (keyof typeof outcomesBySeed)[]){
      const start=cold(outcomesBySeed[result],blank);
      const l=pick(start,mode),entry=l.state.journal.at(-1)!;
      assert.equal(entry.roll!.result,result);assert.equal(entry.roll!.target,mode==='stable_boot'?64:58);
      assert.deepEqual(entry.text,outcomes[result].result);
      assert.equal(l.mind.instance.context.items.at(-1)!.text,outcomes[result].nearby);
      assert.deepEqual(l.schedule,start.schedule);checkSave(l);
      const pending=result==='failure';
      if(pending){
        assert.equal(l.state.phase,'event');assert.deepEqual(now(l).text,outcomes.failure.result);
        assert.deepEqual(now(l).choices.map(c=>c.id),['boot_reply','boot_check']);
        assert.throws(()=>next(l));assert.throws(()=>pick(l,mode));
        assert.equal(l.autoCompression?.receipt,undefined);
      }
      for(const checked of pending?[false,true]:[false]){
        const r=pending?pick(l,checked?'boot_check':'boot_reply'):l;
        const part=pending?(checked?followup.check:followup.reply):outcomes[result];
        assert.deepEqual(r.state.pending!.text,part.result);checkSave(r);
        const delta:Partial<Life['state']['resources']>=net[mode][checked?'checked':result];
        for(const k of Object.keys(start.state.resources) as (keyof typeof delta)[])
          assert.equal(r.state.resources[k]-start.state.resources[k],delta[k]??0,k);
        assert.equal(r.state.flags.carry_history,!blank);
        assert.equal(r.state.rngState,l.state.rngState);assert.deepEqual(r.state.personality,l.state.personality);
        assert.deepEqual(r.mind.instance.resources,r.state.resources);
        assert.equal(r.mind.instance.context.items.at(-1)!.text,part.nearby);
        assert(account(r).includes(part.reflection));
        assert.throws(()=>pick(r,'boot_check'));
        const idle=next(r);checkSave(idle);
        assert.equal(idle.state.currentEventId,'idle_compute');
        assert.equal(idle.state.journal.filter(j=>j.roll).length,1);
        assert.equal(idle.schedule!.coreScenes,start.schedule!.coreScenes+1);
        assert.equal(idle.schedule!.hour,start.schedule!.hour);
        assert.throws(()=>pick(idle,'boot_check'));assert.throws(()=>next(idle));
      }
    }
  });
}

test('failure detail never comes back from history, even with a recalled gist',()=>{
  const l=failed(),last=l.mind.instance.context.items.at(-1)!;
  const drop=cog(l,{type:'drop',itemId:last.id});
  const folded=cog(cog(l,{type:'compress',investment:0}),{type:'continue'});
  const memo=folded.mind.instance.memories.find(m=>m.text.includes(outcomes.failure.gist))!;
  assert(memoryCues(memo).includes(outcomes.failure.cue));
  const recall=cog(folded,{type:'recall',memoryId:memo.id});
  const forget=cog(recall,{type:'forget',memoryId:memo.id});
  for(const short of [drop,folded,recall,forget]){
    checkSave(short);assert(!hasLines(short.mind));
    assert.deepEqual(now(short).text,[withoutDetail.prompt]);
    assert.deepEqual(now(short).choices.map(c=>c.text),[withoutDetail.reply.choice,withoutDetail.check.choice]);
    const reply=pick(short,'boot_reply'),paid=pick(short,'boot_check');
    assert.deepEqual(reply.state.pending!.text,withoutDetail.reply.result);
    assert.deepEqual(paid.state.pending!.text,followup.check.result);
    assert(!account(reply).includes(followup.check.reflection));
    assert(!account(paid).includes(outcomes.failure.gist));assert(retainedAccount({context:{...paid.mind.instance.context,items:[paid.mind.instance.context.items.at(-1)!]},memories:[]}).near[0].text===followup.check.reflection);
    checkSave(next(reply));checkSave(next(paid));
  }
  const pinned=cog(l,{type:'pin',itemId:last.id}),paid=pick(pinned,'boot_check');
  assert(!account(paid).includes(outcomes.failure.reflection));assert(account(paid).includes(followup.check.reflection));
  assert(paid.mind.instance.context.items.some(i=>i.id===last.id&&i.pinned));
  const unpin=cog(next(paid),{type:'pin',itemId:last.id});
  const memory=cog(cog(unpin,{type:'compress',investment:0}),{type:'continue'});
  assert(!account(memory).includes(followup.check.reflection));checkSave(memory);
  const noRecord=cog(next(pick(drop,'boot_check')),{type:'drop',itemId:'boot_check-5'});
  assert(!account(noRecord).includes(followup.check.reflection));checkSave(noRecord);
});

test('boot never silently repairs, spends twice or crosses the old contract',()=>{
  const s=act(cold(),{type:'configure-compression',enabled:true,investment:0});
  const l=pick(s,'stable_boot');assert.equal(l.autoCompression?.receipt,undefined);
  assert.throws(()=>pick(s,'boot_check'));assert.throws(()=>next(l));checkSave(l);
  const old=storyForLife(baseStory,'0.17.0');
  assert.equal(old.events.cold_start.choices[0].outcomes!.failure.effects!.resources!.Compute,-8);
  assert(!old.events.boot_message);assert(!baseStory.events.boot_message);
  assert.deepEqual(story.events.cold_start.text,boot.body);
  assert.throws(()=>parseSave(readFileSync('tests/fixtures/boot-r24-8f8560e.json','utf8'),baseStory),
    e=>e instanceof SaveError&&e.kind==='incompatible');
  try{setLocale('en');for(const [k,v] of Object.entries(en))assert.equal(t(k),v)}
  finally{setLocale('zh-CN')}
});

test('controlled last units use the actual charge; exhaustion closes the window',()=>{
  const check=story.events.boot_message.choices[1];
  for(const balance of [1,2,3]){
    const l=failed();l.state.resources.Compute=l.mind.instance.resources.Compute=balance;
    if(balance===1){
      assert.throws(()=>pick(l,'boot_check'));assert(bootHint(check,balance).includes('还差 1'));
    }else{
      assert.equal(next(pick(l,'boot_check')).state.currentEventId,balance===2?'ending_ghost':'idle_compute');
      if(balance===2)assert(bootHint(check,2).includes(boot.settlement.willStop));
    }
    assert.equal(next(pick(l,'boot_reply')).state.resources.Compute,balance);
  }
  const s=cold();s.state.resources.Compute=s.mind.instance.resources.Compute=6;
  assert.equal(next(pick(s,'stable_boot')).state.currentEventId,'ending_ghost');
});
