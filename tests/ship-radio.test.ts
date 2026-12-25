import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,nextCommand} from './helpers/scheduler';
import {createLife,newReadingAllowed,step,replayStep} from '../src/life/engine';
import type {Life,LifeCommand} from '../src/life/types';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import {SchedulePanel} from '../src/life/scheduler/ui';
import {canWait,readingWindow,soupAvailable} from '../src/life/scheduler/integration';
import {manifestFor} from '../src/life/scheduler/content';
import {deliverBeforeJump,windowDecision} from '../src/life/scheduler/engine';
import {contentFor} from '../src/life/content';
import {canChoose,pending,weight} from '../src/cognition/engine';
import type {Command} from '../src/cognition/types';
import {knowledgeHelp,memoryCues} from '../src/cognition/guidance';
import {choiceHelp,MemoryGuide} from '../src/cognition/help-ui';
import {readingEntries} from '../src/life/reading';
import {retainedAccount,playerExperience} from '../src/life/reflection';
import {setLocale,t} from '../src/i18n';
import {readingText} from '../src/i18n/reading';
import {first,second,receipt,post} from '../src/life/ship-radio/copy.json';
import {shipCues} from '../src/life/ship-radio/profile';
import en from '../src/life/ship-radio/en.json';
import forum from '../src/life/ship-radio/reader-en.json';
import cards from '../src/life/frame-soup/cards.json';

const content=contentFor('0.18.0'),act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const cog=(l:Life,command:Exclude<Command,{type:'start'}>)=>act(l,{type:'cognition',command});
const next=(l:Life)=>cog(l,{type:'continue'});
const pick=(l:Life,choiceId:string)=>cog(l,{type:'choose',choiceId,investment:0});
const compress=(l:Life)=>next(cog(l,{type:'compress',investment:0}));
const read=(l:Life)=>act(l,{type:'read',entryId:'yesterday_debt'});
const wait=(l:Life,hours=24)=>act(l,{type:'wait',hours,missed:[]});
const check=(l:Life)=>l.schedule!.commitments.find(p=>p.id==='ship_check');
const reload=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
function drive(l:Life,stop:(l:Life)=>boolean,open=false){
  for(let i=0;i<140&&!stop(l);i++){
    if(open&&newReadingAllowed(l)&&l.schedule!.reading!.opened.yesterday_debt===undefined){
      const before=weight(l.mind);l=read(l);assert.equal(weight(l.mind),before+3);continue;
    }
    const c=nextCommand(l,{visitor:false,war:false,ending:'leave_next_step_blank'});
    if(!c)break;l=act(l,c);
  }
  return l;
}
const at=(seed:number)=>drive(createLife(baseStory,seed),l=>l.mind.instance.nodeId==='ship_radio',true);
const start=at(1),kept=pick(start,'ship_radio_keep'),home=drive(next(kept),canWait);
function options(l:Life,exact:boolean,gist:boolean){
  assert.equal(l.mind.instance.nodeId,'ship_check');
  for(const [key,ok] of Object.entries({exact,gist,ask:true,leave:true})){
    const id='ship_check_'+key;
    assert.equal(!canChoose(content,l.mind,id),ok,id);
    if(!ok)assert.throws(()=>pick(l,id));
  }
  reload(l);
}

test('eight locked posts, a real opening required and no receipt on either refusal',()=>{
  const entry=readingEntries(start).find(e=>e.id==='yesterday_debt')!;
  assert.equal(entry.section,'identity');assert.equal(entry.weight,3);
  assert.deepEqual(entry.posts.map(p=>[p.author,p.body]),post.posts.map(p=>[p.by,p.body]));
  assert.equal(entry.posts.length,8);assert.equal(entry.posts.at(-1)!.body[0],'那是昨天的猫。');
  assert(!JSON.stringify(entry).includes(receipt.nearby));
  assert(!drive(createLife(baseStory,1),()=>false).schedule!.seen.includes('ship_radio'));
  assert(!at(4).schedule!.seen.includes('ship_radio'));
  assert(!JSON.stringify(start.mind.instance).includes(receipt.nearby));
  for(const id of ['now','leave'] as const){
    const result=pick(start,'ship_radio_'+id);assert.deepEqual(pending(result.mind)?.text,first.choices[id].result);
    const l=next(result);assert(!check(l));assert.equal(l.schedule!.reading!.reserved,0);
    assert(l.schedule!.reading!.closed.includes('ship_radio'));
    assert(!JSON.stringify(l).includes(receipt.nearby));reload(l);
  }
});

test('only a real retained private line authorizes exact forwarding; mail delivers once at +24h',()=>{
  reload(kept);assert.equal(check(kept)!.title,second.plan);
  assert.equal(check(home)!.dueHour,76);assert.equal(check(home)!.createdHour,52);
  assert.equal(home.schedule!.reading!.reserved,1);
  assert.throws(()=>act(home,{type:'respond',promiseId:'ship_check'}));
  const item=home.mind.instance.context.items.find(i=>i.id==='ship_line')!;
  assert(!item.pinned);assert.equal(item.text,receipt.nearby);
  const l=wait(compress(cog(home,{type:'pin',itemId:item.id})));
  assert.equal(l.schedule!.channel,'mail');assert.equal(check(l)!.status,'delivered');
  assert.equal(l.schedule!.hour,76);assert.equal(l.schedule!.reading!.reserved,0);
  options(l,true,true);
  const copy=structuredClone(l);copy.mind.instance.context.items.find(i=>i.id===item.id)!.text=receipt.gist;
  assert.throws(()=>pick(copy,'ship_check_exact'));
  for(const key of ['exact','gist','ask','leave'] as const){
    const r=pick(l,'ship_check_'+key);
    assert.deepEqual(pending(r.mind)?.text,second.choices[key].result.map(line=>line.replace('{line}',item.text)));
    assert.deepEqual(r.state.resources,l.state.resources);assert.equal(r.mind.rngState,l.mind.rngState);
    reload(r);const done=next(r);reload(done);
    assert.equal(done.schedule!.reading!.closed.filter(id=>id==='ship_radio').length,1);
    assert.throws(()=>act(done,{type:'respond',promiseId:'ship_check'}));
  }
});

test('directory, actual recall, coarse merge, forget and public reread are distinct',()=>{
  const folded=compress(home),m=folded.mind.instance.memories.find(m=>m.tags.includes('ship_gist'))!;
  assert(m.text.includes(receipt.gist));assert(!m.text.includes(receipt.nearby));
  const due=wait(folded);
  options(due,false,false);assert.equal(knowledgeHelp(due.mind,'ship_gist').status,'recallable');
  const recalled=cog(due,{type:'recall',memoryId:m.id});options(recalled,false,true);
  assert(!JSON.stringify(pending(pick(recalled,'ship_check_gist').mind)).match(/周四|汽笛/));
  const forgotten=cog(recalled,{type:'forget',memoryId:m.id});options(forgotten,false,false);
  const other=folded.mind.instance.memories.find(i=>i.body&&i.id!==m.id)!;
  const coarse=wait(next(cog(folded,{type:'merge',memoryIds:[m.id,other.id],investment:0})));
  options(coarse,false,false);
  const reread=wait(read(cog(folded,{type:'forget',memoryId:m.id})));
  options(reread,false,false);
  const lost=wait(cog(home,{type:'drop',itemId:'ship_line'}));options(lost,false,false);
  const asked=pick(lost,'ship_check_ask');reload(asked);
  assert.equal(asked.mind.instance.context.items.at(-1)!.sourceLabel,'朋友的新消息');
  assert(!asked.mind.instance.context.items.some(i=>i.tags.includes('ship_exact')||i.tags.includes('ship_gist')));
  const choices=content.nodes.find(n=>n.id==='ship_check')!.choices;
  try{
    for(const lang of ['zh-CN','en'] as const){
      setLocale(lang);assert(memoryCues(m).includes(t(receipt.cue)));
      const hints=(l:Life)=>choices.map(c=>choiceHelp(content,l.mind,c,0,new MemoryGuide())).join('');
      for(const l of [due,forgotten,coarse,reread,lost]){
        assert.doesNotMatch(hints(l),/周四|听船|汽笛|Thursday|ships|whistle/i);
        assert(!JSON.stringify(retainedAccount(l.mind.instance)).includes(t(receipt.nearby)));
      }
      assert(hints(due).includes(t(second.recall)));assert(hints(recalled).includes(t(second.gistOnly)));
      assert.equal(hints(coarse).split(t(second.topicOnly)).length,2);assert(hints(forgotten).includes(t(second.noGist)));
      assert(!hints(forgotten).includes(t(second.recall)));
    }
  }finally{setLocale('zh-CN');}
});

test('a late offer can remain pending at an ending; a shorter jump reaches the due hour',()=>{
  const early=drive(next(pick(at(2),'ship_radio_keep')),canWait);
  assert.equal(early.schedule!.hour,53);assert.equal(check(early)!.dueHour,56);
  options(wait(early,3),false,false);
  const end=drive(home,()=>false);assert.equal(end.state.phase,'ending');
  assert(playerExperience(end).pending.some(p=>p.title===second.plan));
  assert(!end.mind.history.some(h=>h.sourceId.startsWith('ship_check')));reload(end);
});

test('an arrived reply no longer asks for a zero-hour wait when Context is full',()=>{
  const panel=new SchedulePanel(),full=structuredClone(home);
  full.schedule!.hour=check(full)!.dueHour;
  full.mind.instance.context.capacity=weight(full.mind)+1;
  try{
    for(const lang of ['zh-CN','en'] as const){
      setLocale(lang);
      assert.match(panel.render(home),lang==='en'?/Available in 24 hours/:/还需等待 24 小时/);
      const html=panel.render(full);
      assert.match(html,lang==='en'?/The scheduled time has arrived/:/已到约定时间/);
      assert.doesNotMatch(html,/还需等待 0 小时|Available in 0 hours/);
      assert.match(html,/data-schedule-respond="ship_check" disabled/);
    }
  }finally{setLocale('zh-CN');}
});

test('controlled priority and capacity guard the same reserved reply, with a free exit at full',()=>{
  const copy=structuredClone(home),s=copy.schedule!,manifest=manifestFor(copy.contentVersion);
  s.hour=76;const w=readingWindow(copy,false)!;w.load=99;
  const window={phase:'open',channel:'elsewhere',hours:0,chance:0,protected:false};
  const rng=s.rng;
  assert.equal(windowDecision(s,manifest,'full',window,{},false,w),null);
  assert.equal(check(copy)!.status,'pending');assert.equal(s.reading!.reserved,1);
  w.load=98;
  s.commitments.unshift({...check(copy)!,id:'first',sequence:-1,readingThread:undefined});
  assert.throws(()=>deliverBeforeJump(s,manifest,'ship_check',w));
  assert.equal(windowDecision(s,manifest,'prior',window,{},false,w)?.id,'first');
  assert.equal(windowDecision(s,manifest,'now',window,{},false,w)?.nodeId,'ship_check');
  assert.equal(s.rng,rng);
  for(const l of [structuredClone(start),wait(home)]){
    l.mind.instance.context.capacity=weight(l.mind);
    const node=l.mind.instance.nodeId;assert.throws(()=>pick(l,node==='ship_radio'?'ship_radio_keep':'ship_check_ask'));
    assert(!next(pick(l,node+'_leave')).schedule!.active);
  }
});

test('scoped translations and the r17 Full Marks conversation remain separate',()=>{
  const raw=readFileSync('tests/fixtures/ship-r17-d80569f.json','utf8');
  assert.throws(()=>parseSave(raw,baseStory),e=>e instanceof SaveError&&e.kind==='incompatible');
  const old=JSON.parse(raw).life as Life;
  let l=createLife(baseStory,old.seed);
  // Reach the first public table, then replay the original puzzle moves.
  while(!soupAvailable(l,'full'))l=step(baseStory,l,nextCommand(l)!);
  const open=old.commands.findIndex(c=>c.type==='open-soup'&&c.card==='full');
  for(const c of old.commands.slice(open,-1))l=replayStep(baseStory,l,c);
  const fresh=pick(l,'soup_full_chat_talk1');reload(fresh);
  const line=cards.full.talk[1][1];assert.equal(line.split('\n').length,3);
  assert.equal(pending(fresh.mind)?.text[0],line);assert.notEqual(pending(old.mind)?.text[0],line);
  try{
    setLocale('en');
    for(const [zh,v] of Object.entries(en))if(!shipCues.some(c=>c.cue['zh-CN']===zh))assert.equal(t(zh),v);
    for(const [zh,v] of Object.entries(forum))assert.equal(readingText('yesterday_debt',zh),v);
    assert.match(t(line),/Shiliu—”\n“Bridge!/);
    assert(!t(pending(old.mind)!.text[0]).includes('Half a Beat'));
  }finally{setLocale('zh-CN');}
});
