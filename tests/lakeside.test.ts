import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,schedulerJourney} from './helpers/scheduler';
import {step} from '../src/life/engine';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import {contentFor} from '../src/life/content';
import {libraryFor,readingEntries,parseReading} from '../src/life/reading';
import {recallSources} from '../src/life/recall-sources';
import {publicationsFor} from '../src/life/publications/current';
import {publicationFact,validatePublications,visiblePublication} from '../src/life/publications/rules';
import {profileFor} from '../src/life/reading-threads/profiles';
import {manifestFor} from '../src/life/scheduler/content';
import {createSchedule,windowDecision} from '../src/life/scheduler/engine';
import {readingWindow} from '../src/life/scheduler/integration';
import {weight,pending} from '../src/cognition/engine';
import {memoryCues} from '../src/cognition/guidance';
import {retainedAccount} from '../src/life/reflection';
import {memoryText} from '../src/i18n/memory';
import {setLocale,t} from '../src/i18n';
import {readingText} from '../src/i18n/reading';
import {event,post} from '../src/life/lakeside/copy.json';
import en from '../src/life/lakeside/en.json';
import bylines from '../src/life/lakeside/reader-en.json';
import type {Life,LifeCommand} from '../src/life/types';

const route={visitor:false,war:false,ending:'leave_next_step_blank'};
const start=schedulerJourney(2,'lake_wedding',route);
const entryId='lake_wedding_post',flag=publicationFact(entryId);
const act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const pick=(l:Life,key:string)=>act(l,{type:'cognition',command:{type:'choose',choiceId:'lake_wedding_'+key,investment:0}});
const next=(l:Life)=>act(l,{type:'cognition',command:{type:'continue'}});
const read=(l:Life)=>act(l,{type:'read',entryId});
const visible=(l:Life)=>readingEntries(l).filter(e=>e.id===entryId);
const reload=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
const prices={guest:0,voucher:2,patch:1,reflection:1,leave:0};
const keys=Object.keys(prices) as (keyof typeof prices)[];
const version=start.contentVersion;
const manifest=manifestFor(version);

test('an optional public wedding has no reading prerequisite and uses no protected or reserved window',()=>{
  assert.equal(start.schedule!.hour,32);
  assert.equal(start.schedule!.channel,'public');
  assert(!start.commands.some(c=>c.type==='read'));
  assert.equal(start.mind.instance.context.items.at(-1)?.text,event.nearby);
  assert(!JSON.stringify(start).includes('薄荷'));
  assert(!visible(start).length);assert.throws(()=>read(start));reload(start);
  const missed=schedulerJourney(1,undefined,route);
  assert(!missed.schedule!.seen.includes('lake_wedding'));assert(!visible(missed).length);
  const m=structuredClone(manifest),s=createSchedule(2),w=readingWindow(structuredClone(start))!;
  m.encounters=m.encounters.filter(e=>e.id==='lake_wedding');
  const decide=(id:string,protectedScene=false)=>windowDecision(s,m,id,
    {phase:'settled',channel:'public',chance:1,hours:0,protected:protectedScene},{},true,w);
  const rng=s.rng;
  assert.equal(decide('protected',true),null);
  s.commitments.push({id:'due',mode:'choice',role:'branch',title:'due',eventId:'response_application',
    channels:['public'],afterHours:0,afterScenes:0,sequence:0,createdHour:0,dueHour:0,dueScene:0,deferredHours:0,status:'pending'});
  assert.equal(decide('reserved')?.id,'due');assert.equal(s.rng,rng);
  assert.equal(decide('free')?.id,'lake_wedding');
  assert.equal(decide('again'),null);
});

for(const key of keys)test('one atomic wedding result and only its own retained text: '+key,()=>{
  const part=event.choices[key],paid=pick(start,key),attend=key!=='leave';
  assert.deepEqual(pending(paid.mind)?.text,part.result);
  assert(!pending(paid.mind)?.roll);
  assert.deepEqual(paid.state.resources,{...start.state.resources,Compute:start.state.resources.Compute-prices[key]});
  assert.equal(paid.mind.rngState,start.mind.rngState);assert.deepEqual(paid.schedule,start.schedule);
  assert.equal(paid.mind.instance.context.items.at(-1)?.text,part.nearby);
  assert(!JSON.stringify(paid).includes('硅基工贼'));
  assert.equal(Boolean(paid.mind.history.at(-1)!.changes.worldFlags[flag]),attend);
  assert.equal(visible(paid).length,Number(attend));assert.throws(()=>pick(paid,key));reload(paid);
  const back=next(paid);reload(back);
  assert(!back.schedule!.active);
  assert.equal(back.schedule!.scheduledScenes.daily,start.schedule!.scheduledScenes.daily+1);
  assert.deepEqual(back.schedule!.commitments,start.schedule!.commitments);
  assert.equal(back.schedule!.hour,start.schedule!.hour);
  if(!attend){assert.throws(()=>read(back));assert(!JSON.stringify(back).includes('薄荷'));return;}
  assert.equal(visible(back)[0].sourceRecord,'ADD-024');
  assert.equal(visible(back)[0].section,'compute');
  assert.equal(visible(back)[0].posts.length,9);
  const seen=read(back);reload(seen);
  assert.deepEqual(seen.state.resources,back.state.resources);
  const item=seen.mind.instance.context.items.at(-1)!;
  assert.equal(item.text,post.nearby);
  assert.equal(item.meaning!.clauses[0].epistemic,'reported');
  assert.throws(()=>read(seen));
  const folded=next(act(seen,{type:'cognition',command:{type:'compress',investment:0}}));
  const memory=folded.mind.instance.memories.find(m=>m.body?.topic==='lake_wedding')!;
  assert.equal(memory.body!.clauses[0].gist,part.gist);
  assert.equal(memory.body!.clauses[1].epistemic,'reported');
  assert.deepEqual(memoryCues(memory),[part.cue,post.cue]);
  const recalled=act(folded,{type:'cognition',command:{type:'recall',memoryId:memory.id}});
  assert(recalled.mind.instance.context.items.at(-1)!.text.includes(part.gist));
  const forgotten=act(recalled,{type:'cognition',command:{type:'forget',memoryId:memory.id}});
  const reread=read(forgotten);reload(reread);
  assert.equal(visible(reread).length,1);
  assert.equal(reread.state.resources.Compute,paid.state.resources.Compute);
  const kept=JSON.stringify([reread.mind.instance.context,retainedAccount(reread.mind.instance)]);
  assert(!kept.includes(part.gist)&&!kept.includes(part.nearby));
  try{setLocale('en');assert.doesNotMatch(memoryText(memory.text,memory.body)+memoryCues(memory).join(),/[一-龥]/)}
  finally{setLocale('zh-CN')}
});

test('controlled low balances allow exact spending, then shut down only after confirmation',()=>{
  for(const n of [1,2,3])for(const key of keys){
    const l=structuredClone(start);l.mind.instance.resources.Compute=l.state.resources.Compute=n;
    const balance=n-prices[key];
    if(balance<0){assert.throws(()=>pick(l,key));assert(!visible(l).length);continue}
    const paid=pick(l,key);assert(pending(paid.mind));assert.equal(paid.state.resources.Compute,balance);
    const done=next(paid);assert.equal(done.state.currentEventId==='ending_ghost',balance===0);
    assert.equal(visible(done).length,Number(key!=='leave'));
  }
  const full=structuredClone(start);full.mind.instance.context.capacity=weight(full.mind);
  for(const k of keys.filter(k=>k!=='leave'))assert.throws(()=>pick(full,k));
  assert(!visible(next(pick(full,'leave'))).length);
});

test('wedding visibility does not bypass the delivery gate, publishing cap or source checks',()=>{
  const p=publicationsFor(version),content=contentFor(version),profile=profileFor(version),library=libraryFor(version);
  assert.equal(p.posts.length,4);assert.equal(publicationsFor('0.17.0').posts.length,2);
  assert(!recallSources(start).some(s=>s.id===entryId));
  assert(recallSources(next(pick(start,'guest'))).some(s=>s.id===entryId));
  const gap=p.posts.find(e=>e.id==='gap_public_summary')!;
  assert(!visiblePublication(p,gap,{[flag]:true,[publicationFact(gap.id)]:true}));
  assert.throws(()=>parseReading({...library,entries:[...library.entries,{...visible(pick(start,'guest'))[0],id:'duplicate'}]}),/来源编号重复/);
  const bad=structuredClone(p);bad.links.find(l=>l.post===entryId)!.choice='lake_wedding_leave';
  assert.throws(()=>validatePublications(bad,content,profile,library.entries,manifest),/固定普通选择/);
  const extra={...gap,id:'extra',sourceRecord:'overflow'};
  assert.throws(()=>validatePublications({...p,posts:[...p.posts,extra]},content,profile,[...library.entries,extra],manifest),/上限/);
  const delayed=structuredClone(p);delayed.links.find(l=>l.post===gap.id)!.onDelivery='invalid';
  assert.throws(()=>validatePublications(delayed,content,profile,library.entries,manifest),/承诺/);
  const forged=createSave(start);forged.life.mind.world.flags[flag]=true;
  assert.throws(()=>parseSave(JSON.stringify(forged),baseStory));
});

test('scoped wedding text and frozen r19 saves stay distinct',()=>{
  try{
    setLocale('en');
    for(const [zh,v] of Object.entries(en))assert.equal(t(zh),v);
    for(const [zh,v] of Object.entries(bylines))assert.equal(readingText(entryId,zh),v);
  }finally{setLocale('zh-CN')}
  assert.throws(()=>parseSave(readFileSync('tests/fixtures/lake-r19-0910f2d.json','utf8'),baseStory),
    e=>e instanceof SaveError&&e.kind==='incompatible');
});

test('auto-compression waits for confirmation and includes the resumed scene exactly once',()=>{
  let filled=start;
  for(const entry of readingEntries(start).sort((a,b)=>b.weight-a.weight)){
    if(weight(filled.mind)+entry.weight>99||filled.mind.instance.context.items.some(i=>i.sourceId===entry.id))continue;
    filled=act(filled,{type:'read',entryId:entry.id});
    if(weight(filled.mind)===99)break;
  }
  assert.equal(weight(filled.mind),99);
  const on=act(filled,{type:'configure-compression',enabled:true,investment:0});
  const paid=pick(on,'reflection'),plain=next(pick(filled,'reflection'));
  assert.equal(weight(paid.mind),100);assert.deepEqual(paid.autoCompression,on.autoCompression);
  const done=next(paid);
  assert.equal(done.mind.instance.nodeId,plain.mind.instance.nodeId);
  assert.equal(done.autoCompression!.receipt!.before,weight(plain.mind));
  assert.equal(done.autoCompression!.receipt!.after,weight(done.mind));
  assert.equal(done.state.resources.Compute,on.state.resources.Compute-1);
  assert.equal(visible(done).length,1);reload(done);
});
