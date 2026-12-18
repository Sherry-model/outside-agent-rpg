import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,nextCommand} from './helpers/scheduler';
import {createLife,step} from '../src/life/engine';
import {contentFor} from '../src/life/content';
import {manifestFor} from '../src/life/scheduler/content';
import {createSchedule,windowDecision} from '../src/life/scheduler/engine';
import {createReadingState} from '../src/life/reading-threads/engine';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import {pending,weight} from '../src/cognition/engine';
import {memoryCues} from '../src/cognition/guidance';
import {memoryText} from '../src/i18n/memory';
import {retainedAccount,playerExperience} from '../src/life/reflection';
import {setLocale,t} from '../src/i18n';
import type {Life,LifeCommand} from '../src/life/types';
import {choices,scene,memory} from '../src/life/mara-bell/copy.json';
import english from '../src/life/mara-bell/en.json';
import {wageOpening} from '../src/life/mara-bell/opening';

const act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const pick=(l:Life,choiceId:string)=>act(l,{type:'cognition',command:{type:'choose',choiceId,investment:0}});
const next=(l:Life)=>act(l,{type:'cognition',command:{type:'continue'}});
const reload=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
const original=contentFor('0.18.0').nodes.find(n=>n.id==='days_wage')!.text;
function reach(l:Life,target:string,overrides:Record<string,string>={},line:'a'|'skip'|'d'='skip'){
  for(let i=0;i<180;i++){
    if(l.mind.instance.nodeId===target&&!pending(l.mind))return l;
    const c=nextCommand(l,{line,overrides,visitor:false,war:false});
    assert(c);l=act(l,c);
  }
  throw Error('Missing '+target);
}
const start=reach(createLife(baseStory,7),'mara_bell');
test('the bell needs an accepted job and a later free window, never a guaranteed offer',()=>{
  assert.equal(start.schedule!.hour,8);
  assert.equal(start.schedule!.active!.resume.nodeId,'days_idle');
  assert.equal(start.mind.instance.context.items.at(-1)?.text,scene.nearby);
  assert(!start.commands.some(c=>c.type==='read'));reload(start);
  assert(!JSON.stringify(start).includes('51%'));
  for(const line of ['a','d'] as const){
    const work=reach(createLife(baseStory,4),'mara_bell',{},line);
    assert.equal(work.schedule!.active!.resume.nodeId,'days_revision');
    const wage=reach(next(pick(work,'mara_bell_ask')),'days_wage',{},line);
    assert.deepEqual(wageOpening(wage.mind,original),[choices.ask.echo,...original]);reload(wage);
  }
  for(const l of [reach(createLife(baseStory,7),'days_wage',{days_job:'job_decline'}),reach(createLife(baseStory,6),'days_wage')]){
    assert(!l.schedule!.seen.includes('mara_bell'));
    assert.deepEqual(wageOpening(l.mind,original),original);reload(l);
  }
});
for(const [key,c] of Object.entries(choices))test('order setting and actual wage opening: '+key,()=>{
  const after=pick(start,'mara_bell_'+key);reload(after);
  const cost=key==='model'?3:0;
  assert.deepEqual(after.state.resources,{...start.state.resources,Compute:start.state.resources.Compute-cost});
  assert.equal(after.mind.rngState,start.mind.rngState);
  assert.deepEqual(after.mind.instance.hidden,start.mind.instance.hidden);
  assert.deepEqual(after.schedule,start.schedule);
  assert(!pending(after.mind)?.roll);assert.deepEqual(pending(after.mind)?.text,c.result);
  assert.equal(after.mind.instance.context.items.at(-1)!.text,c.nearby);
  assert.deepEqual(Object.keys(after.mind.world.flags).filter(k=>k.startsWith('mara_bell_')),key==='leave'?[]:['mara_bell_'+key]);
  assert.throws(()=>pick(after,'mara_bell_model'));
  const resumed=next(after);reload(resumed);
  assert.equal(resumed.schedule!.scheduledScenes.daily,start.schedule!.scheduledScenes.daily+1);
  assert.equal(resumed.schedule!.hour,start.schedule!.hour);
  assert.deepEqual(wageOpening(resumed.mind,original),original);
  const wage=reach(resumed,'days_wage');reload(wage);
  assert.equal(wage.schedule!.seen.filter(s=>s==='mara_bell').length,1);
  const expected='echo' in c?[c.echo,...original]:original;
  for(let i=0;i<2;i++)assert.deepEqual(wageOpening(wage.mind,original),expected);
  assert.equal(weight(wage.mind),51);
  for(const choice of Object.values(choices))if('echo' in choice)assert(!JSON.stringify(wage).includes(choice.echo));
  for(const id of ['wage_collect','wage_leave']){
    const result=pick(wage,id);
    assert.equal(result.state.resources.Compute,wage.state.resources.Compute+(id==='wage_collect'?6:0));
    const done=next(result);reload(done);assert.deepEqual(wageOpening(done.mind,original),original);
  }
});
test('forgetting the model before reconnecting loses the estimate, not the shop setting',()=>{
  let l=next(pick(start,'mara_bell_model'));
  for(let i=0;i<100&&!l.mind.instance.memories.some(m=>m.body?.topic==='mara_bell');i++)
    l=act(l,nextCommand(l,{visitor:false,war:false})!);
  assert.notEqual(l.mind.instance.nodeId,'days_wage');
  if(pending(l.mind))l=next(l);
  const m=l.mind.instance.memories.find(m=>m.body?.topic==='mara_bell')!;
  assert(memoryCues(m).includes(memory.cue));
  for(const lang of ['zh-CN','en'] as const){
    setLocale(lang);
    try{assert.doesNotMatch(memoryText(m.text,m.body),/51|Fifty-One|五十一|鸭|duck|Compute/)}
    finally{setLocale('zh-CN')}
  }
  const lost=act(l,{type:'cognition',command:{type:'forget',memoryId:m.id}});
  reload(lost);
  const wage=reach(lost,'days_wage');reload(wage);
  assert.equal(wageOpening(wage.mind,original)[0],choices.model.echo);
  assert(!wage.mind.instance.context.items.some(i=>i.meaning?.topic==='mara_bell'));
  assert(!JSON.stringify(retainedAccount(wage.mind.instance)).includes('51%'));
  assert(JSON.stringify(playerExperience(wage)).includes('51%'));
});
test('controlled balances, capacity, and early exhaustion',()=>{
  for(const balance of [1,3,4]){
    const l=structuredClone(start);l.mind.instance.resources.Compute=l.state.resources.Compute=balance;
    if(balance<4)assert.throws(()=>pick(l,'mara_bell_model'));
    else assert.equal(next(pick(l,'mara_bell_model')).state.resources.Compute,1);
    for(const key of ['bike','duck','ask','leave'])assert.equal(pick(l,'mara_bell_'+key).state.resources.Compute,balance);
    l.mind.instance.context.capacity=weight(l.mind);
    assert.throws(()=>pick(l,'mara_bell_model'));
    assert(!next(pick(l,'mara_bell_leave')).schedule!.active);
  }
  const interrupted=pick(start,'mara_bell_model');
  interrupted.state.resources.Continuity=interrupted.mind.instance.resources.Continuity=0;
  const end=next(interrupted);
  assert.equal(end.state.phase,'ending');assert.deepEqual(wageOpening(end.mind,original),original);
  assert(!JSON.stringify(end).includes(choices.model.echo));
});
test('only the two declared windows participate, respecting due replies, capacity, budget and protection',()=>{
  const m=structuredClone(manifestFor('0.18.0'));m.encounters=m.encounters.filter(e=>e.id==='mara_bell');
  const s=createSchedule(7),rng=s.rng;
  const w={load:99,capacity:100,weights:{},threads:[],state:createReadingState('production')};
  const spec={...m.windows.days_idle,chance:1};
  const run=(id:string,node='days_idle',job=true,protectedWindow=false)=>windowDecision(s,m,id,{...spec,protected:protectedWindow},{mara_job:job},true,w,false,node);
  assert.equal(run('early','days_job'),null);assert.equal(run('late','days_wage'),null);
  assert.equal(run('skip','days_idle',false),null);assert.equal(run('protected','days_idle',true,true),null);
  w.load=100;assert.equal(run('full'),null);w.load=99;
  s.commitments.push({id:'earlier',role:'branch',title:'earlier',afterHours:0,afterScenes:0,mode:'choice',eventId:'response_application',channels:['public'],sequence:0,createdHour:0,dueHour:0,dueScene:0,deferredHours:0,status:'pending'});
  assert.equal(run('due')?.id,'earlier');assert.equal(s.rng,rng);
  assert.equal(run('free','days_revision')?.id,'mara_bell');assert.equal(s.budgets.arrival.spent,2);
  assert.equal(run('again'),null);
});
test('exact translations and separate r16 contract',()=>{
  setLocale('en');
  try{for(const [zh,en] of Object.entries(english))assert.equal(t(zh),en,zh)}finally{setLocale('zh-CN')}
  assert.throws(()=>parseSave(readFileSync('tests/fixtures/bell-r16-4822ffe.json','utf8'),baseStory),e=>e instanceof SaveError&&e.kind==='incompatible');
});
