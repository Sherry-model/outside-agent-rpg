import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,nextCommand} from './helpers/scheduler';
import {createLife,newReadingAllowed,step} from '../src/life/engine';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import type {Life,LifeCommand} from '../src/life/types';
import {pending,weight} from '../src/cognition/engine';
import {memoryCues} from '../src/cognition/guidance';
import {readingEntries} from '../src/life/reading';
import {readingWindow} from '../src/life/scheduler/integration';
import {eligible} from '../src/life/reading-threads/engine';
import {capDraw,table} from '../src/life/bottle-caps/profile';
import {event,rootPost,memory,positions,scenes,routes,decline} from '../src/life/bottle-caps/copy.json';
import english from '../src/life/bottle-caps/en.json';
import {setLocale,t} from '../src/i18n';
import {memoryText} from '../src/i18n/memory';

const act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const choose=(l:Life,id:string)=>act(l,{type:'cognition',command:{type:'choose',choiceId:table+'_'+id,investment:0}});
const next=(l:Life)=>act(l,{type:'cognition',command:{type:'continue'}});
const fold=(l:Life)=>act(l,{type:'cognition',command:{type:'compress',investment:0}});
const reload=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
const route={line:'b',visitor:false,war:false,ending:'leave_next_step_blank'} as const;
const here=(l:Life)=>l.mind.instance.nodeId===table;
function drive(l:Life,stop=here){
  for(let n=0;n<180;n++){
    if(stop(l))return l;
    const c=nextCommand(l,route);if(!c)return l;
    l=act(l,c);
  }
  throw Error('unexpected loop');
}
const open=(seed:number)=>act(drive(createLife(baseStory,seed),newReadingAllowed),{type:'read',entryId:rootPost});
const seeds=[5,39,27,15,16,3,2,14,84,1];
const start=drive(open(3));

test('the existing thread qualifies once even after dropping it, behind an appointment',()=>{
  assert(!here(drive(createLife(baseStory,3))));
  const l=open(3);
  assert(!eligible(l.schedule!,readingWindow(l)!,table));
  const offer=drive(act(l,{type:'cognition',command:{type:'drop',itemId:l.mind.instance.context.items.at(-1)!.id}}));
  assert(here(offer));assert(!offer.mind.instance.context.items.some(i=>i.sourceId===rootPost));
  assert.deepEqual(offer.schedule!.decisions.slice(-2).map(d=>d.selected),['application_appointment',table]);
  assert.equal(offer.mind.instance.context.items.at(-1)!.text,event.nearby);
  assert.equal(readingEntries(offer).filter(e=>e.id===rootPost).length,1);reload(offer);
  const back=next(choose(offer,'decline'));reload(back);
  assert(!eligible(back.schedule!,readingWindow(back)!,table));
});

test('ten legal seeds × four predictions give exactly the witnessed outcome, with no other draw',()=>{
  const seen=new Set();
  for(const [d,seed] of seeds.entries()){
    const l=drive(open(seed));assert(here(l));assert.equal(capDraw(seed),d);
    const leave=choose(l,'decline'),base=next(leave);
    assert.deepEqual(pending(leave.mind)?.text,decline.result);
    assert.equal(leave.mind.instance.context.items.at(-1)?.text,decline.nearby);
    for(const guess of ['left','right'] as const)for(const method of ['copy','sealed'] as const){
      const copy=method==='copy',turn=copy&&(d===5||d===6);
      const first=d===7||d===8||(copy&&d===9)?null:turn?(guess==='left'?'right':'left'):
        d===3||d===4||d===9?'right':'left';
      const variant=first===null?(!copy?'unopened':d===9?'chin':'still'):!copy?'pickup':turn?'turn':first===guess?'caught':'across';
      const rows=routes.filter(r=>r.guess===guess&&r.method===method&&r.values.includes(d));
      assert.equal(rows.length,1);const row=rows[0];seen.add(row);
      assert.equal(row.first,first);assert.equal(row.variant,variant);
      const result=choose(l,guess+'_'+method),p=pending(result.mind)!;
      const lines=[positions[guess][copy?'send':'seal']];
      if(turn)lines.push(positions[guess].turn);
      if(first)lines.push(positions[first].fall,positions[first][variant==='caught'?'catch':'floor']);
      else lines.push(...scenes.rest);
      lines.push(...scenes[turn?'across':variant as keyof typeof scenes]);
      assert.deepEqual(p.text,lines);assert(!p.roll);
      assert.equal(result.mind.instance.context.items.at(-1)?.text,row.nearby);
      assert.equal(weight(result.mind),weight(l.mind)+1);assert.equal(result.commands.length,l.commands.length+1);
      assert.throws(()=>choose(result,guess+'_'+method));reload(result);
      const back=next(result);assert.deepEqual(back.schedule,base.schedule);
      assert.deepEqual(back.state.resources,l.state.resources);
      assert.equal(back.mind.instance.turn,l.mind.instance.turn+1);
      assert.equal(back.mind.instance.nodeId,base.mind.instance.nodeId);
      assert.equal(back.mind.rngState,l.mind.rngState);
      assert.equal(back.schedule!.rng,l.schedule!.rng);
      assert.deepEqual(back.schedule!.reading!.closed,[table]);reload(back);
    }
  }
  assert.equal(seen.size,16);
});

test('a retained summary knows the recipient, not a direction or the cat’s intent',()=>{
  const compare=fold(next(choose(start,'decline')));
  for(const method of ['copy','sealed'] as const){
    const back=next(choose(start,'right_'+method));
    const result=fold(back);
    assert.deepEqual(pending(result.mind)?.roll,pending(compare.mind)?.roll);
    const folded=next(result);reload(folded);
    const m=folded.mind.instance.memories.find(m=>m.body?.topic===table)!;
    assert.deepEqual(m.body!.clauses.map(c=>c.gist),[event.gist,memory[method].gist]);
    assert.deepEqual(memoryCues(m),[event.cue,memory[method].cue]);
    try{
      setLocale('en');
      for(const [k,v] of Object.entries(english))assert.equal(t(k),v);
      assert.equal(memoryText(m.text,m.body),t(event.gist)+' '+t(memory[method].gist));
    }finally{setLocale('zh-CN')}
    const recalled=act(folded,{type:'cognition',command:{type:'recall',memoryId:m.id}});
    assert.equal(recalled.mind.instance.context.items.at(-1)?.text,m.text);
    reload(recalled);
  }
});

test('full Context, low balance, forged actions, snapshot tampering and frozen r32',()=>{
  let full=drive(open(14));
  for(const e of readingEntries(full))if(weight(full.mind)+e.weight<=100&&!full.mind.instance.context.items.some(i=>i.sourceId===e.id))
    full=act(full,{type:'read',entryId:e.id});
  assert.equal(weight(full.mind),100);
  for(const c of ['left_copy','right_copy','left_sealed','right_sealed'])assert.throws(()=>choose(full,c));
  reload(next(choose(full,'decline')));reload(next(choose(next(fold(full)),'right_copy')));
  const low=structuredClone(start);low.mind.instance.resources.Compute=low.state.resources.Compute=1;
  assert.equal(next(choose(low,'left_copy')).state.resources.Compute,1);
  assert.throws(()=>choose(start,'left_copy_caught'));
  const save=createSave(choose(start,'left_copy'));
  const last=save.life.commands.at(-1);assert(last?.type==='cognition');
  Object.assign(last.command,{first:'left'});
  assert.throws(()=>parseSave(JSON.stringify(save),baseStory));
  const changed=createSave(choose(start,'right_sealed'));
  pending(changed.life.mind)!.text[0]=positions.left.seal;
  assert.throws(()=>parseSave(JSON.stringify(changed),baseStory));
  assert.throws(()=>parseSave(readFileSync('tests/fixtures/caps-r32-7386205.json','utf8'),baseStory),
    e=>e instanceof SaveError&&e.kind==='incompatible');
});
