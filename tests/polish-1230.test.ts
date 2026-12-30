import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,schedulerJourney} from './helpers/scheduler';
import {createLife,step,totalTurn} from '../src/life/engine';
import type {Life,LifeCommand} from '../src/life/types';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import {routedContent} from '../src/life/content';
import {pending,weight} from '../src/cognition/engine';
import {knowledgeHelp,memoryCues} from '../src/cognition/guidance';
import {nearPanel} from '../src/cognition/panels';
import {exposures,pendingSample,sampleBody} from '../src/life/rain/rules';
import {receiptActions} from '../src/life/ship-radio/display';
import {choiceHint} from '../src/life/decision-gap/display';
import {playerExperience,retainedAccount} from '../src/life/reflection';
import {pin,job,wage} from '../src/life/bookings/copy.json';
import english from '../src/life/bookings/en.json';
import {setLocale,t} from '../src/i18n';

const raw=readFileSync('tests/fixtures/polish-r31-6297cc2.json','utf8');
const old:Life=JSON.parse(raw).life;
const act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const choose=(l:Life,choiceId:string)=>act(l,{type:'cognition',command:{type:'choose',choiceId,investment:0}});
const next=(l:Life)=>act(l,{type:'cognition',command:{type:'continue'}});
const keep=(l:Life)=>act(l,{type:'pin-rain-sample'});
const at=(n:number)=>old.commands.slice(0,n).reduce(act,createLife(baseStory,old.seed));
const reload=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
const pins=(l:Life)=>l.mind.instance.context.items.filter(i=>i.pinned).map(i=>i.id);
const scene=(l:Life)=>routedContent(l.contentVersion,l.mind).nodes.find(n=>n.id===l.mind.instance.nodeId)!;
const cart=at(49),blank=at(50);

test('each stop and weather setting permits exactly one sample pin, never a return without sampling',()=>{
  for(const e of exposures){
    const result=choose(cart,e.id),prompt=receiptActions(result.mind);
    assert.equal(prompt.includes('data-pin-receipt="rain"'),e.save);
    if(!e.save){assert.throws(()=>keep(result));continue}
    assert.equal(pendingSample(result.mind)?.text,sampleBody(e.stop));
    assert(prompt.indexOf('data-act="continue"')<prompt.indexOf('data-pin-receipt'));
    const a=next(result),b=keep(result);
    assert.deepEqual(pins(b),['rain_'+e.stop+'_sample']);
    assert.deepEqual(a.schedule,b.schedule);assert.equal(totalTurn(a),totalTurn(b));
    assert.deepEqual(a.state,b.state);assert.equal(a.mind.rngState,b.mind.rngState);
    assert.equal(a.mind.instance.nodeId,b.mind.instance.nodeId);
    assert.equal(b.commands.length,a.commands.length);
    assert.throws(()=>keep(a));assert.throws(()=>keep(b));reload(b);
  }
});

test('pending sample is bound to its own choice and original, with no general unlock in Nearby',()=>{
  const panel=nearPanel(blank.mind,routedContent(blank.contentVersion,blank.mind),0);
  assert(panel.includes(pin.locked));assert.equal(panel.match(/back-to-receipt/g)?.length,1);
  assert.match(panel,/data-cog-pin="rain_inside_sample"[^>]*disabled/);
  assert.throws(()=>act(blank,{type:'cognition',command:{type:'pin',itemId:'rain_inside_sample'}}));
  for(const patch of [{memoryId:'recalled'},{weight:1},{sourceId:'rain_cart/rain_inside_on_sample'},
    {text:sampleBody('edge')},{historyId:'h1'},{id:'rain_outside_sample'}]){
    const l=structuredClone(blank);Object.assign(pendingSample(l.mind)!,patch);
    assert.equal(receiptActions(l.mind),'');assert.throws(()=>keep(l));
  }
  const missing=structuredClone(blank);missing.mind.instance.context.items.pop();assert.throws(()=>keep(missing));
  const mismatch=structuredClone(blank);mismatch.mind.history.at(-1)!.command={type:'choose',choiceId:'rain_inside_off_only',investment:0};
  assert.throws(()=>keep(mismatch));
  const already=structuredClone(blank);pendingSample(already.mind)!.pinned=true;
  assert(receiptActions(already.mind).includes(pin.kept));assert.throws(()=>keep(already));
  const first=cart.mind.instance.context.items[0];
  const swap=choose(act(cart,{type:'cognition',command:{type:'pin',itemId:first.id}}),'rain_inside_off_sample');
  const prompt=receiptActions(swap.mind);assert(prompt.includes(pin.replace)&&prompt.includes('old-pin'));
  assert.deepEqual(pins(next(swap)),[first.id]);
  const saved=keep(swap);assert.deepEqual(pins(saved),['rain_inside_sample']);
  assert(saved.mind.instance.context.items.some(i=>i.id===first.id&&!i.pinned));reload(saved);
});

test('100/100 return applies pin before compression, without a second roll or charge',()=>{
  const less=act(at(48),{type:'cognition',command:{type:'drop',itemId:'reading-offpeak_thinking-10'}});
  for(const enabled of [true,false]){
    const l=choose(act(less,{type:'configure-compression',enabled,investment:4}),'rain_inside_off_sample');
    assert.equal(weight(l.mind),100);
    const a=next(l),b=keep(l);
    assert.deepEqual(pins(b),['rain_inside_sample']);assert.equal(a.mind.rngState,b.mind.rngState);
    assert.equal(a.state.resources.Compute,b.state.resources.Compute);
    assert.equal(b.state.resources.Compute,l.state.resources.Compute-(enabled?4:0));
    assert.deepEqual(b.autoCompression?.receipt?.roll,a.autoCompression?.receipt?.roll);
    assert.equal(!!b.autoCompression?.receipt,enabled);
    assert.deepEqual(a.schedule,b.schedule);reload(b);
  }
});

test('early pin leaves the letter choice open and a retained plan recallable at the third meeting',()=>{
  const mail=old.commands.slice(52,57).reduce(act,keep(blank));
  assert(receiptActions(mail.mind).includes('old-pin'));
  const swap=act(mail,{type:'pin-dog-letter'});assert.deepEqual(pins(swap),['dog_mail_wait']);reload(swap);
  const again=old.commands.slice(57,69).reduce(act,mail);
  assert.deepEqual(pins(again),['rain_inside_sample']);
  const choice=knowledgeHelp(again.mind,'dog_plan').candidates[0];
  assert(choice);assert.equal(knowledgeHelp(again.mind,'dog_original').candidates.length,0);
  const recalled=act(again,{type:'cognition',command:{type:'recall',memoryId:choice.id}});
  assert.throws(()=>choose(recalled,'dog_third_letter'));reload(choose(recalled,'dog_third_plan'));
  assert.throws(()=>parseSave(raw,baseStory),(e:unknown)=>e instanceof SaveError&&e.kind==='incompatible');
  const tampered=createSave(again);tampered.life.commands[50]={type:'cognition',command:{type:'continue'}};
  assert.throws(()=>parseSave(JSON.stringify(tampered),baseStory));
});

test('the three bookings and ledger depend on hiring alone, on both workshop and non-workshop paths',()=>{
  assert.deepEqual(scene(at(17)).text,job.body);
  const shift=scene(at(43));assert(shift.text.some(s=>s.includes('shift=5')));assert.equal(shift.text.length,3);
  for(const line of ['a','b'] as const)for(const hired of [true,false]){
    const l=schedulerJourney(4,'days_wage',{line,visitor:false,war:false,overrides:{days_job:hired?'job_accept':'job_decline'}});
    assert.equal(l.mind.history.some(h=>h.sourceId.startsWith('pg_e02_')),line==='a');
    const view=hired?wage.accepted:wage.passing;
    assert.deepEqual(scene(l).text,[view.opening,wage.common,view.line]);
    const here=l.mind.instance.context.items.find(i=>i.id==='days_wage_note')!;
    assert.equal(here.text,view.nearby);assert.equal(here.meaning?.clauses[0].gist,view.gist);
    assert(!l.mind.instance.context.items.some(i=>i.id==='decision_job_accept'));
    if(!hired)assert.throws(()=>choose(l,'wage_collect'),{message:wage.passing.wage_collect.blocked});
    else reload(choose(l,'wage_collect'));
    const leave=choose(l,'wage_leave');assert.equal(leave.state.resources.Compute,l.state.resources.Compute);
    assert.deepEqual(pending(leave.mind)?.text,[view.wage_leave.result]);
    assert.equal(leave.mind.instance.context.items.at(-1)?.text,view.wage_leave.nearby);reload(leave);
  }
});

test('recap does not displace a retained settlement with the earlier unpaid offer or infer it after forgetting',()=>{
  const i=at(69).mind.instance;
  const offer=i.memories.find(m=>m.text.includes(wage.accepted.gist))!;
  const paid=i.context.items.find(n=>n.id==='decision_wage_collect')!;
  assert(memoryCues(offer).includes(wage.accepted.cue));
  const account=(items:typeof i.context.items)=>JSON.stringify(retainedAccount({memories:[offer],context:{...i.context,items}}));
  // Fable shares this summary and still gets its normal summary slot.
  const settled=account([paid]);assert(settled.includes('Fable'));
  const offerNote=scene(at(67)).inject![0];
  const direct=schedulerJourney(4,'days_wage',{line:'b',visitor:false,war:false});
  const both=choose(direct,'wage_collect').mind.instance;
  const pair=both.context.items.filter(n=>n.id===offerNote.id||n.id===paid.id);
  assert.equal(pair.length,2);
  const near=retainedAccount({memories:[],context:{...both.context,items:pair}}).near;
  assert.deepEqual(near.map(n=>n.text),[wage.accepted.wage_collect.nearby]);
  assert(!settled.includes('尚未领取'));
  assert(account([]).includes('尚未领取'));assert(!account([]).includes('结清'));
  assert(offer.text.includes(wage.accepted.gist));
});

test('controlled Compute 94–100 shows actual receipts and scoped translations for the advance and balance',()=>{
  try{
    for(const locale of ['zh-CN','en'] as const){
      setLocale(locale);
      if(locale==='en')for(const [zh,en] of Object.entries(english))if(zh!==wage.accepted.wage_collect.cap)assert.equal(t(zh),en);
      for(const [n,id,amount] of [[17,'job_accept',4],[67,'wage_collect',6]] as const){
        const l=at(n);
        for(let before=94;before<=100;before++){
          l.state.resources.Compute=l.mind.instance.resources.Compute=before;
          const delta=Math.min(100-before,amount);
          const hint=t(choiceHint(l.mind,scene(l).choices.find(c=>c.id===id)!)!);
          assert(hint.includes(delta+' Compute'),hint);
          if(id==='wage_collect'&&delta>0&&delta<6&&locale==='en')assert(hint.endsWith('The balance cap applies.'));
          const done=choose(l,id);
          assert.equal(done.state.resources.Compute,before+delta);
          assert(playerExperience(done).entries.at(-1)?.result.at(-1)?.endsWith('Compute +'+delta));
        }
      }
    }
  }finally{setLocale('zh-CN')}
});
