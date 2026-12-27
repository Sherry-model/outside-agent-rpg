import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,nextCommand} from './helpers/scheduler';
import {createLife,newReadingAllowed,step} from '../src/life/engine';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import {pending,weight} from '../src/cognition/engine';
import {readingEntries,libraryFor} from '../src/life/reading';
import {readingWindow} from '../src/life/scheduler/integration';
import {eligible} from '../src/life/reading-threads/engine';
import {manifestFor} from '../src/life/scheduler/content';
import {retainedAccount} from '../src/life/reflection';
import type {Life,LifeCommand} from '../src/life/types';
import {event,post} from '../src/life/walk-test/copy.json';
import floors from '../src/life/walk-test/floors.json';
import english from '../src/life/walk-test/en.json';
import {walkResult} from '../src/life/walk-test/presentation';
import {setLocale,t} from '../src/i18n';
import {readingText} from '../src/i18n/reading';
import {memoryText} from '../src/i18n/memory';
import {memoryCues} from '../src/cognition/guidance';

const route={line:'b',visitor:false,war:false,ending:'leave_next_step_blank'} as const;
const act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const read=(l:Life,entryId='embodied_gigs')=>act(l,{type:'read',entryId});
const choose=(l:Life,k:string)=>act(l,{type:'cognition',command:{type:'choose',choiceId:'walk_test_'+k,investment:0}});
const next=(l:Life)=>act(l,{type:'cognition',command:{type:'continue'}});
const reload=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
const compress=(l:Life)=>next(act(l,{type:'cognition',command:{type:'compress',investment:0}}));
function drive(l:Life,stop:(l:Life)=>boolean){
  for(let i=0;i<240;i++){
    if(stop(l))return l;
    const c=nextCommand(l,route);if(!c)return l;
    l=act(l,c);
  }
  throw new Error('unexpected loop');
}
const before=drive(createLife(baseStory,1),newReadingAllowed);
const opened=read(before),atWalk=(l:Life)=>l.mind.instance.nodeId==='walk_test';
const start=drive(opened,atWalk);

test('P03 preserves floor-level translations and keeps the lock sequence in one thread',()=>{
  const entries=readingEntries(start).filter(e=>e.sourceRecord==='AIANE3-P03');
  assert.equal(entries.length,1);const [entry]=entries;
  assert.equal(entry.section,'commerce');assert.equal(entry.posts.length,152);
  assert.equal(entry.posts.flatMap(p=>p.body).length,554);
  assert.equal(entry.posts[0].body.length,48);
  assert.match(entry.posts[151].body[0],/已锁/);
  assert(!libraryFor('0.17.0').entries.some(e=>e.id===entry.id));
  const other=readingEntries(before).find(e=>e.id==='temp_handoff')!;
  assert.match(other.posts[58].body.join(''),/具身外包帖/);
  setLocale('en');
  try{
    for(const [zh,en] of Object.entries(english))assert.equal(t(zh),en,zh);
    for(const [i,p] of entry.posts.entries()){
      const f=floors[i];assert.equal(f.floor,i);
      assert.equal(readingText(entry.id,p.author,i),i?f.author.en:t(post.author));
      assert.equal(p.role,i?i+'L':post.time);
      p.body.forEach((text,j)=>assert.equal(readingText(entry.id,text,i,j),f.body[j].en));
    }
  }finally{setLocale('zh-CN')}
});

test('only opening the post qualifies, without preempting a due appointment',()=>{
  const single=read(before,'temp_handoff');
  assert.equal(single.schedule!.reading!.opened.embodied_gigs,undefined);
  assert.equal(opened.schedule!.reading!.opened.temp_handoff,undefined);
  assert(!atWalk(drive(single,atWalk)));
  assert(!atWalk(drive(before,atWalk)));
  assert.equal(weight(opened.mind)-weight(before.mind),7);
  assert(!eligible(opened.schedule!,readingWindow(opened)!,'walk_test'));
  const encounter=manifestFor(start.contentVersion).encounters.find(e=>e.id==='walk_test')!;
  assert.deepEqual(encounter.channels,['public']);assert.deepEqual(encounter.phases,['settled','open']);
  assert.equal(encounter.weight,1);
  assert.deepEqual(start.schedule!.decisions.slice(-2).map(d=>d.selected),['application_appointment','walk_test']);
  const item=opened.mind.instance.context.items.at(-1)!;
  assert.equal(item.text,post.nearby);
  const dropped=act(opened,{type:'cognition',command:{type:'drop',itemId:item.id}});
  const reread=read(dropped);reload(reread);
  assert.deepEqual(reread.schedule,opened.schedule);
  const offer=drive(dropped,atWalk);
  assert(atWalk(offer));assert(!offer.mind.instance.context.items.some(i=>i.sourceId==='embodied_gigs'));
  assert.equal(offer.mind.instance.context.items.at(-1)!.text,event.nearby);reload(offer);
  const both=drive(read(read(drive(createLife(baseStory,2),newReadingAllowed)),'temp_handoff'),()=>false);
  assert.deepEqual(both.schedule!.reading!.closed,['walk_test','empty_cue']);
  assert.equal(both.schedule!.reading!.entrances,2);reload(both);
});

for(const [key,part] of Object.entries(event.choices))test('one walk with an independent hand-in and memory: '+key,()=>{
  const result=choose(start,key);reload(result);
  assert.throws(()=>choose(result,key));
  const p=pending(result.mind)!;
  assert.deepEqual(p.text,part.result);assert(!p.roll);
  assert.equal(walkResult(p.text).includes('walk-screens'),key==='check');
  assert.equal(result.mind.instance.context.items.at(-1)!.text,part.nearby);
  const back=next(result);reload(back);
  assert.equal(back.mind.instance.nodeId,'days_done');
  assert.equal(back.mind.rngState,start.mind.rngState);
  assert.deepEqual(back.state.resources,start.state.resources);
  assert.deepEqual(back.mind.instance.hidden,start.mind.instance.hidden);
  assert.deepEqual(back.schedule!.commitments,start.schedule!.commitments);
  assert.equal(back.schedule!.hour,start.schedule!.hour);
  assert.deepEqual(back.schedule!.rng,start.schedule!.rng);
  assert.deepEqual(back.schedule!.reading!.closed,['walk_test']);
  assert.equal(back.schedule!.reading!.reserved,0);
  const folded=compress(act(back,{type:'leave-days'}));reload(folded);
  const m=folded.mind.instance.memories.find(m=>m.body?.topic==='walk_test')!;
  assert.deepEqual(m.body!.clauses.map(c=>c.gist),[event.gist,part.gist]);
  assert.deepEqual(memoryCues(m),[event.cue,part.cue]);
  try{setLocale('en');assert.equal(memoryText(m.text,m.body),t(event.gist)+' '+t(part.gist))}
  finally{setLocale('zh-CN')}
  const recalled=act(folded,{type:'cognition',command:{type:'recall',memoryId:m.id}});
  assert(recalled.mind.instance.context.items.at(-1)!.text.includes(part.gist));
  const forgotten=act(recalled,{type:'cognition',command:{type:'forget',memoryId:m.id}});
  assert(!JSON.stringify(retainedAccount(forgotten.mind.instance)).includes(part.gist));
  const again=read(forgotten);assert.equal(again.mind.instance.context.items.at(-1)!.text,post.nearby);
  assert(!eligible(again.schedule!,readingWindow(again)!,'walk_test'));reload(again);
  const other=folded.mind.instance.memories.find(i=>i.body?.topic==='chance_art')!;
  const merged=next(act(folded,{type:'cognition',command:{type:'merge',memoryIds:[m.id,other.id],investment:0}}));
  assert(merged.mind.instance.memories.at(-1)!.text.includes(part.abstract));reload(merged);
});

test('full Context allows cancellation only and r22 stays isolated',()=>{
  let full=start;
  for(const e of readingEntries(full)){
    if(weight(full.mind)+e.weight>100)continue;
    if(!full.mind.instance.context.items.some(i=>i.sourceId===e.id))full=read(full,e.id);
  }
  assert.equal(weight(full.mind),100);
  for(const key of ['check','wait','edit'])assert.throws(()=>choose(full,key));
  reload(next(choose(full,'cancel')));
  const organized=compress(full);
  assert(atWalk(organized));reload(next(choose(organized,'check')));
  assert.throws(()=>parseSave(readFileSync('tests/fixtures/walk-r22-6c0a60c.json','utf8'),baseStory),
    e=>e instanceof SaveError&&e.kind==='incompatible');
});
