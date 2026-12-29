import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,nextCommand,schedulerJourney} from './helpers/scheduler';
import {createLife,newReadingAllowed,step} from '../src/life/engine';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import {readingEntries} from '../src/life/reading';
import {routedContent} from '../src/life/content';
import {playerExperience,retainedAccount} from '../src/life/reflection';
import {pending,weight} from '../src/cognition/engine';
import {memoryCues} from '../src/cognition/guidance';
import {exposures,sampleBody,stops} from '../src/life/rain/rules';
import {RainView,frozenRain,rentHint} from '../src/life/rain/display';
import {examples,positions,returns,sample} from '../src/life/rain/copy.json';
import {setLocale,t} from '../src/i18n';
import en from '../src/life/rain/en.json';
import type {Life,LifeCommand} from '../src/life/types';

const act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const choose=(l:Life,choiceId:string)=>act(l,{type:'cognition',command:{type:'choose',investment:0,choiceId}});
const next=(l:Life)=>act(l,{type:'cognition',command:{type:'continue'}});
const fold=(l:Life)=>next(act(l,{type:'cognition',command:{type:'compress',investment:0}}));
const reload=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
const route={line:'b',visitor:false,war:false,ending:'leave_next_step_blank'} as const;
const ad=schedulerJourney(4,'days_cat',route);
const paid=choose(ad,'rain_rent');
function fill(l:Life,n:number){
  for(const e of readingEntries(l))if(weight(l.mind)+e.weight<=n&&!l.mind.instance.context.items.some(i=>i.sourceId===e.id))
    l=act(l,{type:'read',entryId:e.id});
  assert.equal(weight(l.mind),n);
  return l;
}

test('the original ad still works and only a paid connection exposes the cart',()=>{
  const ids=routedContent(ad.contentVersion,ad.mind).nodes.find(n=>n.id==='days_cat')!.choices.map(c=>c.id);
  assert.deepEqual(ids,['cat_sample','cat_appendix','cat_leave','rain_rent']);
  for(const id of ids.slice(0,3)){
    const back=next(choose(ad,id));
    assert.equal(back.schedule!.hour,ad.schedule!.hour+4);
    assert(!back.mind.instance.context.items.some(i=>i.id.startsWith('rain_')));
  }
  assert.equal(paid.mind.instance.nodeId,'rain_cart');
  assert.equal(paid.state.resources.Compute,ad.state.resources.Compute-2);
  assert.deepEqual(paid.schedule,ad.schedule);
  assert.deepEqual(paid.news,ad.news);
  assert.deepEqual(paid.mind.instance.context,ad.mind.instance.context);
  assert.equal(paid.mind.instance.turn,ad.mind.instance.turn);
  assert.equal(paid.mind.rngState,ad.mind.rngState);
  assert.throws(()=>choose(ad,'rain_inside_on_sample'));
  for(const id of ['rain_rent','rain_far_on_only','rain_inside_other_sample','cat_leave'])assert.throws(()=>choose(paid,id));
  assert.throws(()=>act(paid,{type:'cognition',command:{type:'choose',choiceId:'rain_edge_on_only',investment:4}}));
  reload(paid);
  const old=readFileSync('tests/fixtures/rain-r29-670b2df.json','utf8');
  assert.throws(()=>parseSave(old,baseStory),e=>e instanceof SaveError&&e.kind==='incompatible');
});

test('fixed eaves, reversible moves and exact final exposure in both languages',()=>{
  try{
    setLocale('en');
    for(const [key,value] of Object.entries(en))assert.equal(t(key),value);
    for(const locale of ['zh-CN','en'] as const){
      setLocale(locale);
      const v=new RainView();
      for(const action of ['back','back','forward','forward','forward','back','weather'])v.move(action);
      assert.equal(v.stop,'edge');assert.equal(v.weather,false);
      assert.equal(v.snapshot(paid.mind).front,'101010000200');
      assert(!v.render(paid.mind).includes('rain-legend'));
      for(const stop of stops)assert.equal(sampleBody(stop),examples[stop]);
    }
  }finally{setLocale('zh-CN')}
  assert.equal(exposures.length,12);
  for(const e of exposures){
    const r=choose(paid,e.id),note=r.mind.instance.context.items.at(-1)!;
    assert.equal(note.text,e.save?examples[e.stop]:positions[e.stop].onlyNearby);
    assert.equal(weight(r.mind),weight(ad.mind)+(e.save?12:1));
    assert.equal(r.state.resources.Compute,paid.state.resources.Compute);
    assert.equal(r.mind.instance.turn,ad.mind.instance.turn+1);
    assert.equal(r.mind.rngState,ad.mind.rngState);
    assert.equal(r.schedule!.hour,ad.schedule!.hour);
    assert(frozenRain(r.mind).includes('data-cart="'+e.stop+'"'));
    assert.equal(frozenRain(r.mind).includes('rain-place'),e.weather);
    assert.equal(pending(r.mind)!.text[0],e.save?(e.stop==='inside'?sample.blankSaved:returns.saved):positions[e.stop].ending);
    assert.throws(()=>choose(r,e.id));reload(r);
    const altered=createSave(r),c=altered.life.commands.at(-1)!;
    if(c.type==='cognition'&&c.command.type==='choose')c.command.choiceId=e.id.replace(e.weather?'_on_':'_off_',e.weather?'_off_':'_on_');
    assert.throws(()=>parseSave(JSON.stringify(altered),baseStory));
  }
});

test('Compute floor, directory-inclusive sample costs, full exit and deferred cleanup',()=>{
  // Controlled resources only, never exported.
  for(const n of [2,3]){
    const l=structuredClone(ad);l.state.resources.Compute=l.mind.instance.resources.Compute=n;
    if(n===2){assert.throws(()=>choose(l,'rain_rent'));assert.match(rentHint(l.mind),/还差 1 Compute/)}
    else assert.equal(next(choose(choose(l,'rain_rent'),'rain_edge_off_only')).state.resources.Compute,1);
  }
  const full=fill(ad,100);
  assert.throws(()=>choose(full,'rain_rent'));assert.doesNotThrow(()=>choose(full,'cat_leave'));
  for(const n of [88,89,99,100]){
    const l=n===100?fill(paid,n):choose(fill(ad,n),'rain_rent');
    assert.equal(weight(l.mind),n);
    if(n===88)assert.equal(weight(choose(l,'rain_inside_off_sample').mind),100);
    else assert.throws(()=>choose(l,'rain_inside_on_sample'));
    if(n===89)assert(new RainView().render(l.mind).includes(returns.shortOne));
    const r=choose(l,'rain_inside_on_only');assert.equal(weight(r.mind),n+1);reload(next(r));
  }
  const auto=act(fill(ad,99),{type:'configure-compression',enabled:true,investment:0});
  const l=choose(auto,'rain_rent');assert.equal(weight(l.mind),99);
  const back=next(choose(l,'rain_edge_on_only'));assert((back.autoCompression?.receipt?.before??0)>=100);reload(back);
});

test('one ad window for all four lines, including the prepaid night order and the column',()=>{
  for(const line of ['a','b','c','d'] as const){
    const path={...route,line,overrides:{pg_e03:'pg_e03_prepared'}};
    const l=schedulerJourney(4,'days_cat',path),rent=choose(l,'rain_rent');
    const leave=next(choose(l,'cat_leave'));
    for(const e of exposures){
      const b=next(choose(rent,e.id));
      assert.equal(b.schedule!.hour,l.schedule!.hour+4);
      assert.equal(b.schedule!.rng,leave.schedule!.rng);
      assert.deepEqual(b.schedule!.decisions,leave.schedule!.decisions);
      assert.deepEqual(b.news,leave.news);
      assert.equal(b.mind.instance.turn,leave.mind.instance.turn);
    }
    const finish=(start:Life)=>{
      let b=start;
      const nodes=new Set<string>();
      for(let i=0;i<120&&b.interlude==='active';i++){
        if(!pending(b.mind))nodes.add(b.mind.instance.nodeId);
        b=act(b,nextCommand(b,path)!);
      }
      assert.equal(b.interlude,'complete');
      assert(nodes.has('days_fable'));
      if(line==='a')assert(nodes.has('pg_e04_prepared')&&b.mind.world.flags.pg_a_night_prepaid);
      if(line==='b')assert(nodes.has('pg_e07_trial')&&nodes.has('pg_e08_persona'));
      reload(b);
      return [...nodes];
    };
    assert.deepEqual(finish(next(choose(rent,'rain_edge_on_sample'))),finish(leave));
  }
});

test('a due Half a Dog visit delayed by load resumes only after handback',()=>{
  let l=createLife(baseStory,5);
  while(!newReadingAllowed(l))l=act(l,nextCommand(l,route)!);
  l=act(l,{type:'read',entryId:'goodnight_checksum'});
  while(l.mind.instance.nodeId!=='days_revision'||pending(l.mind))l=act(l,nextCommand(l,route)!);
  l=next(choose(fill(l,99),'revision_read'));
  assert.equal(l.schedule!.decisions.at(-1)?.reason,'reading-capacity');
  while(l.mind.instance.nodeId!=='days_cat'||pending(l.mind)||weight(l.mind)>=90)l=act(l,nextCommand(l,route)!);
  const cart=choose(l,'rain_rent'),r=choose(cart,'rain_edge_on_only');
  assert.deepEqual(r.schedule,l.schedule);
  assert.throws(()=>act(cart,{type:'respond',promiseId:'dog_visit_flop'}));
  const visit=next(r);
  assert.equal(visit.mind.instance.nodeId,'dog_second');
  assert.equal(visit.schedule!.hour,28);
  assert.equal(visit.schedule!.active!.resume.nodeId,'rain_cart');reload(visit);
  const back=next(choose(visit,'dog_second_end'));
  assert.equal(back.mind.instance.nodeId,'days_fable');
  assert.equal(back.schedule!.hour,28);reload(back);
});

test('only a retained original can reproduce the two traces, including a quiet sample',()=>{
  function noTrace(l:Life){
    const i=l.mind.instance;
    assert.doesNotMatch(JSON.stringify([retainedAccount(i),playerExperience(l),i.context,i.memories]),/[·─●]{12}/);
  }
  for(const stop of stops){
    noTrace(next(choose(paid,'rain_'+stop+'_on_only')));
    const original=next(choose(paid,'rain_'+stop+'_on_sample'));
    noTrace(act(original,{type:'cognition',command:{type:'drop',itemId:'rain_'+stop+'_sample'}}));
    let l=fold(original);
    for(let i=0;i<12;i++)l=act(l,nextCommand(l,route)!);
    l=fold(pending(l.mind)?next(l):l);
    const m=l.mind.instance.memories.find(m=>m.text.includes(positions[stop].sampleGist))!;
    assert(memoryCues(m).includes(positions[stop].sampleCue));noTrace(l);
    const recalled=act(l,{type:'cognition',command:{type:'recall',memoryId:m.id}});
    noTrace(recalled);reload(recalled);
    const forgotten=act(recalled,{type:'cognition',command:{type:'forget',memoryId:m.id}});
    noTrace(forgotten);reload(forgotten);
  }
});
