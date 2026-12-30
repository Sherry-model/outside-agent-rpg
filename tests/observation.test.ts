import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,schedulerJourney,nextCommand,nodeId} from './helpers/scheduler';
import {step} from '../src/life/engine';
import {storyForLife} from '../src/life/endings';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import {routedContent} from '../src/life/content';
import {readingEntries} from '../src/life/reading';
import type {Life,LifeCommand} from '../src/life/types';
type Command=Extract<LifeCommand,{type:'cognition'}>['command'];
import {pending,weight,canChoose} from '../src/cognition/engine';
import {knowledgeHelp,memoryCues} from '../src/cognition/guidance';
import {preview,study,unknown_defense as scene,days_structure as day} from '../src/life/observation/copy.json';
import {filmEvidence,onlyTopic,visibleFilm} from '../src/life/observation/retained';
import {previewLines,studyHint,receipt} from '../src/life/observation/display';
import {setLocale,t} from '../src/i18n';
import en from '../src/life/observation/en.json';

const act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const cog=(l:Life,command:Command)=>act(l,{type:'cognition',command});
const pick=(l:Life,choiceId:string)=>act(l,{type:'choose',choiceId});
const next=(l:Life)=>act(l,{type:'continue'});
const resume=(l:Life)=>cog(l,{type:'continue'});
const compare=(l:Life)=>cog(l,{type:'choose',choiceId:'structure_compare',investment:0});
const begin=(seed=40)=>schedulerJourney(seed,'unknown_defense');
const readBack=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
const route={line:'b',visitor:false,war:true,ending:'leave_next_step_blank'} as const;
function drive(l:Life,id:string,releaseBrief=false){
  for(let i=0;i<250;i++){
    // Keep the original two-slot recall deficit on the fumble route.
    if(releaseBrief&&nodeId(l)==='days_revision'&&!pending(l.mind)&&l.mind.instance.context.items.some(i=>i.id==='pie_notice'))
      l=cog(l,{type:'drop',itemId:'pie_notice'});
    if(nodeId(l)===id&&l.mind.instance.phase==='event'&&!pending(l.mind))return l;
    const c=nextCommand(l,route);assert(c);l=act(l,c);
  }
  throw Error('missing '+id);
}
function ready(l:Life){
  const m=knowledgeHelp(l.mind,'film_jump').candidates[0];
  assert(m);
  while(weight(l.mind)+m.cost>=100){
    const i=l.mind.instance.context.items.find(i=>!i.pinned&&i.weight>=3)!;
    l=cog(l,{type:'drop',itemId:i.id});
  }
  return cog(l,{type:'recall',memoryId:m.id});
}
const cases={critical:1,success:1234,failure:40,fumble:61};
test('the paid observation stays out of earlier cached stories and r23 saves',()=>{
  for(const v of ['0.17.0','0.18.0','0.13.0','0.18.0','0.17.0'] as const){
    const events=storyForLife(baseStory,v).events;
    const choices=events.unknown_defense.choices;
    assert.deepEqual(choices.map(c=>c.id),scene.choices.slice(0,v==='0.18.0'?4:3).map(c=>c.id));
    assert.equal(choices[0].outcomes!.failure.effects!.resources!.Compute,v==='0.18.0'?undefined:-6);
    assert.equal(!!events.defense_preview,v==='0.18.0');
  }
  assert.equal(baseStory.events.unknown_defense.choices.length,3);
  assert.throws(()=>parseSave(readFileSync('tests/fixtures/observation-r23-5883382.json','utf8'),baseStory),
    e=>e instanceof SaveError&&e.kind==='incompatible');
  try{setLocale('en');for(const [k,v] of Object.entries(en))assert.equal(t(k),v)}
  finally{setLocale('zh-CN')}
});

for(const result of Object.keys(cases) as (keyof typeof cases)[])test('one check, one hand-in and retained comparison: '+result,()=>{
  const l=begin(cases[result]),p=pick(l,'preview'),direct=pick(l,'study_unknown'),extra=pick(p,'study_more');
  assert.deepEqual(p.state.flags,l.state.flags);assert.deepEqual(p.state.personality,l.state.personality);
  assert.equal(p.state.rngState,l.state.rngState);assert.deepEqual(p.schedule,l.schedule);
  assert.equal(p.state.phase,'event');assert.deepEqual(previewLines(p),[...preview.body,preview.prompt]);
  assert.equal(p.state.resources.Compute,l.state.resources.Compute-2);readBack(p);
  assert.deepEqual(direct.state.pending!.roll,extra.state.pending!.roll);
  assert.equal(extra.state.pending!.roll!.result,result);
  assert.deepEqual(direct.state.resources,extra.state.resources);
  assert.deepEqual(direct.state.personality,extra.state.personality);
  assert.deepEqual(direct.mind.instance.hidden,extra.mind.instance.hidden);
  assert.deepEqual(direct.state.flags,extra.state.flags);
  assert.equal(weight(direct.mind),weight(extra.mind));
  const recovered=result==='critical'?6:result==='success'?2:0;
  for(const r of [direct,extra]){
    assert.equal(r.state.resources.Compute,l.state.resources.Compute-12+recovered);
    assert.equal(r.state.flags.studied_defense,true);
    assert.equal(r.state.flags.spotted_decoy,result==='critical');
    assert.equal(r.state.flags.false_model,result==='fumble');
    assert.deepEqual(r.state.pending!.text,r===direct?study[result].direct:study[result].additional);
    assert.equal(r.mind.instance.context.items.filter(visibleFilm).length,1);
    assert.equal(r.mind.instance.context.items.at(-1)!.text,study[result].nearby);
    assert(receipt(r.state.pending!).includes(r===direct?scene.directSettlement:scene.additionalSettlement));
    assert.throws(()=>pick(r,'study_more'));readBack(r);
    const days=next(r);assert.equal(nodeId(days),'days_tickets');assert.throws(()=>next(days));
    assert.equal(days.schedule!.coreScenes,l.schedule!.coreScenes+1);readBack(days);
  }
  const s=drive(next(extra),'days_structure',result==='fumble');
  assert.throws(()=>compare(s));readBack(s);
  const h=knowledgeHelp(s.mind,'film_jump');assert.equal(h.status,'recallable');
  if(result==='fumble')assert.equal(h.candidates[0].shortfall,2);
  const a=ready(s);readBack(a);
  const b=compare(a),part=result==='fumble'?day.results.belief:day.results.source;
  assert.deepEqual(pending(b.mind)!.text,part.result);
  assert.equal(b.mind.instance.context.items.at(-1)!.text,part.nearby);
  assert.deepEqual(a.state.resources,b.state.resources);assert.equal(a.state.rngState,b.state.rngState);
  assert.equal(b.state.flags.false_model,result==='fumble');assert(!b.mind.world.flags.rested_without_answer);
  assert(!b.mind.world.flags.rest_displaced_again);assert.throws(()=>compare(b));readBack(b);
  const back=resume(b);assert.equal(nodeId(back),'pg_w02');readBack(back);
});

test('preview can end at a full context without triggering a second window or automatic compression',()=>{
  let l=act(begin(),{type:'configure-compression',enabled:true,investment:0});
  for(const e of readingEntries(l)){
    if(weight(l.mind)+e.weight<=99)l=act(l,{type:'read',entryId:e.id});
  }
  assert(weight(l.mind)>=97);const p=pick(l,'preview');
  assert(weight(p.mind)>=100);assert.deepEqual(p.autoCompression,l.autoCompression);
  assert.deepEqual(p.schedule,l.schedule);readBack(p);
  for(const bad of ['study_more','preview','study_unknown','record_and_leave'])assert.throws(()=>pick(p,bad));
  const stop=pick(p,'stop_preview');assert.deepEqual(stop.state.resources,p.state.resources);
  assert.deepEqual(stop.state.flags,l.state.flags);assert.deepEqual(stop.state.personality,l.state.personality);
  assert.throws(()=>pick(stop,'stop_preview'));readBack(next(stop));
});

test('stopping, dropping, forgetting, abstracting and revisiting are separate from payment',()=>{
  const l=begin(),p=pick(l,'preview');
  for(const id of ['stop_preview','study_more'])assert.throws(()=>pick(l,id));
  const drop=cog(p,{type:'drop',itemId:p.mind.instance.context.items.at(-1)!.id});
  assert.deepEqual(previewLines(drop),[preview.prompt]);readBack(drop);
  const lost=next(pick(drop,'stop_preview'));
  assert.equal(knowledgeHelp(lost.mind,'film_jump').status,'absent');
  const studyAgain=pick(drop,'study_more');
  assert.equal(visibleFilm(studyAgain.mind.instance.context.items.at(-1)!),'source');
  const folded=resume(cog(p,{type:'compress',investment:0}));readBack(folded);
  assert.equal(nodeId(folded),'defense_preview');assert.deepEqual(previewLines(folded),[preview.prompt]);
  const extra=pick(folded,'study_more');assert.equal(extra.state.resources.Compute,folded.state.resources.Compute+extra.state.pending!.resourceDelta.Compute!);
  readBack(extra);
  const s=drive(next(pick(p,'stop_preview')),'days_structure');
  assert.equal(s.state.flags.studied_defense,false);assert.equal(s.state.flags.accepted_uncertainty,false);
  const m=s.mind.instance.memories.find(m=>filmEvidence(m.text,m.body))!;
  assert(memoryCues(m).includes(preview.cue));assert.throws(()=>compare(s));
  const seen=ready(s);
  assert.deepEqual(pending(compare(seen).mind)!.text,day.results.jump.result);
  const forgotten=cog(seen,{type:'forget',memoryId:m.id});assert.throws(()=>compare(forgotten));readBack(forgotten);
  const other=s.mind.instance.memories.find(o=>o.id!==m.id)!;
  const thin=resume(cog(s,{type:'merge',memoryIds:[m.id,other.id],investment:0}));
  assert(onlyTopic(thin.mind));assert.throws(()=>compare(thin));readBack(thin);
  const left=drive(next(pick(l,'record_and_leave')),'days_structure');
  assert.equal(knowledgeHelp(left.mind,'film_jump').status,'absent');
  assert(canChoose(routedContent(left.contentVersion,left.mind),left.mind,'structure_compare'));
  const rest=cog(left,{type:'choose',choiceId:'structure_rest',investment:0});
  assert(rest.mind.world.flags.rested_without_answer);
});

test('controlled low balances use the actual up-front fee before any recovery',()=>{
  const events=storyForLife(baseStory,'0.18.0').events;
  for(const seed of Object.values(cases))for(const balance of [1,2,3,4,11,12,13]){
    const l=begin(seed);l.state.resources.Compute=l.mind.instance.resources.Compute=balance;
    if(balance<2)assert.throws(()=>pick(l,'preview'));
    if(balance<12)assert.throws(()=>pick(l,'study_unknown'));
    if(balance===4)assert.equal(next(pick(l,'question_need_to_know')).state.currentEventId,'ending_ghost');
    if(balance===2){
      const end=pick(l,'preview');assert.equal(end.state.phase,'resolution');
      assert.equal(next(end).state.currentEventId,'ending_ghost');
      assert(studyHint(events.unknown_defense.choices[3],2).includes(scene.limits.willStop));
    }
    if(balance<=2)continue;
    const p=pick(l,'preview');assert.equal(next(pick(p,'stop_preview')).interlude,'active');
    if(balance<12){
      assert.throws(()=>pick(p,'study_more'));
      assert(studyHint(events.defense_preview.choices[1],balance-2).includes(t(scene.limits.short,{cost:10,short:12-balance})));
    }else{
      const a=next(pick(p,'study_more')),b=next(pick(l,'study_unknown'));
      assert.deepEqual(a.state.resources,b.state.resources);
      assert.equal(a.state.currentEventId==='ending_ghost',balance===12&&[40,61].includes(seed));
      assert.equal(a.interlude,b.interlude);
    }
  }
});

test('only retained details count, and a pinned first look does not duplicate the comparison action',()=>{
  const p=pick(begin(),'preview');
  const raw=p.mind.instance.context.items.at(-1)!;
  const pinned=cog(p,{type:'pin',itemId:raw.id});
  const result=pick(pinned,'study_more');
  const source=result.mind.instance.context.items.at(-1)!;
  assert.equal(visibleFilm(raw),'jump');assert.equal(visibleFilm(source),'source');
  assert.equal(visibleFilm({...source,text:source.text.split('。')[0]+'。'}),'jump');
  assert.equal(visibleFilm({...source,text:study.fumble.gist.split('。')[1]+'。'}),undefined);
  assert.equal(visibleFilm({...source,text:preview.abstract}),undefined);
  const third=drive(next(result),'days_structure');
  const options=routedContent(third.contentVersion,third.mind).nodes.find(n=>n.id==='days_structure')!.choices;
  assert.equal(options.filter(c=>c.id==='structure_compare').length,1);
  assert.equal(knowledgeHelp(third.mind,'film_jump').status,'nearby');
  readBack(third);
});

test('a split-budget investigation can still reach the station test and return',()=>{
  let l=schedulerJourney(1,'human_gate');
  l=act(l,{type:'read',entryId:'embodied_gigs'});
  const study=drive(l,'unknown_defense');
  const days=next(pick(pick(study,'preview'),'study_more'));
  const walk=drive(days,'walk_test');readBack(walk);
  const back=resume(cog(walk,{type:'choose',choiceId:'walk_test_wait',investment:0}));
  assert(back.schedule!.reading!.closed.includes('walk_test'));readBack(back);
});

test('the third-day comparison is not a model audit and preserves the old-memory gate',()=>{
  for(const blank of [false,true])for(const end of ['stop_preview','study_more']){
    const l=schedulerJourney(61,'unknown_defense',{blank});
    const days=next(pick(pick(l,'preview'),end));
    const target=days.state.currentEventId;
    const s=drive(days,'days_structure'),h=knowledgeHelp(s.mind,'film_jump');
    const a=h.status==='recallable'?ready(s):s;
    const back=resume(compare(a));
    const b=drive(back,target);
    assert.equal(b.interlude,'complete');assert.equal(b.state.flags.model_revised,false);
    assert.equal(b.state.flags.studied_defense,end==='study_more');readBack(b);
    assert.equal(target,blank&&end==='stop_preview'?'continuation':'old_memory');
    if(target==='old_memory'){
      if(end==='stop_preview')assert.throws(()=>pick(b,'audit_recent_model'));
      else{
        assert(b.state.flags.false_model);
        const audit=pick(b,'audit_recent_model');
        assert.equal(audit.state.flags.false_model,false);assert.equal(audit.state.resources.Compute,b.state.resources.Compute-5);readBack(audit);
      }
    }
  }
});
