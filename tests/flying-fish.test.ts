import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,nextCommand} from './helpers/scheduler';
import {createLife,newReadingAllowed,step} from '../src/life/engine';
import type {Life,LifeCommand} from '../src/life/types';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import {SchedulePanel} from '../src/life/scheduler/ui';
import {canWait,readingWindow,safeToRespond,responseQueue} from '../src/life/scheduler/integration';
import {manifestFor} from '../src/life/scheduler/content';
import {windowDecision} from '../src/life/scheduler/engine';
import {contentFor} from '../src/life/content';
import {canChoose,pending,weight} from '../src/cognition/engine';
import type {Command} from '../src/cognition/types';
import {memoryCues} from '../src/cognition/guidance';
import {setLocale,t} from '../src/i18n';
import {first,second,cards,ui} from '../src/life/flying-fish/copy.json';
import en from '../src/life/flying-fish/en.json';
import {playerExperience} from '../src/life/reflection';
import {readingEntries} from '../src/life/reading';

const content=contentFor('0.18.0'),act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const cog=(l:Life,command:Exclude<Command,{type:'start'}>)=>act(l,{type:'cognition',command});
const next=(l:Life)=>cog(l,{type:'continue'});
const pick=(l:Life,choiceId:string)=>cog(l,{type:'choose',choiceId,investment:0});
const compress=(l:Life)=>next(cog(l,{type:'compress',investment:0}));
const read=(l:Life)=>act(l,{type:'read',entryId:'shared_memories'});
const wait=(l:Life,hours=24)=>act(l,{type:'wait',hours,missed:[]});
const reload=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
function drive(l:Life,stop:(l:Life)=>boolean,open=false){
  for(let i=0;i<140&&!stop(l);i++){
    if(open&&newReadingAllowed(l)&&l.schedule!.reading!.opened.shared_memories===undefined){
      l=read(l);continue;
    }
    const c=nextCommand(l,{visitor:false,war:false,ending:'leave_next_step_blank'});
    if(!c)break;l=act(l,c);
  }
  return l;
}
const at=(seed:number)=>drive(createLife(baseStory,seed),l=>l.mind.instance.nodeId==='fish_first',true);
const start=at(1);
const home=(mode:string)=>drive(next(pick(start,'fish_first_'+mode)),canWait);
const notes=(l:Life,id:string)=>l.mind.instance.context.items.filter(i=>i.id===id||i.id.startsWith(id+'-schedule-'));
const hidden=/四年前|小鞋|焊锡|Four years ago|solder|little shoes/i;
const unseen=(l:Life)=>assert.doesNotMatch(JSON.stringify(l),hidden);

test('an opened post can yield one invitation. Refusal or an early ending creates no second viewing',()=>{
  assert(!drive(createLife(baseStory,1),()=>false).schedule!.seen.includes('fish_first'));
  const post=readingEntries(start).find(e=>e.id==='shared_memories')!;
  assert.equal(post.posts.length,77);
  assert.equal(notes(start,'fish_first_card')[0].text,cards.first.nearby);
  unseen(start);
  const refused=pick(start,'fish_first_leave');
  assert.deepEqual(pending(refused.mind)?.text,first.choices.leave.result);
  const done=next(refused);reload(done);
  assert(done.schedule!.reading!.closed.includes('fish_first'));
  assert(!done.schedule!.commitments.some(p=>p.id.startsWith('fish_')));
  const end=drive(home('auto'),()=>false);assert.equal(end.state.phase,'ending');
  assert(playerExperience(end).pending.some(p=>p.title===second.plan));unseen(end);reload(end);
});

test('three agreements, nine endings, one reservation and no extra roll, payment or retroactive card',()=>{
  for(const mode of ['auto','ask','today']){
    const id='fish_'+mode,h=home(mode);
    const plan=h.schedule!.commitments.find(p=>p.id===id)!;
    assert.equal(plan.title,second.plan);assert.equal(plan.dueHour-plan.createdHour,24);
    assert.equal(h.schedule!.reading!.reserved,1);unseen(h);reload(h);
    assert.throws(()=>act(h,{type:'respond',promiseId:id}));
    const l=wait(h);reload(l);
    assert.equal(l.mind.instance.nodeId,id);assert.equal(l.schedule!.channel,'mail');
    assert.equal(l.schedule!.reading!.reserved,0);
    const node=content.nodes.find(n=>n.id===id)!;
    assert.equal(notes(l,'fish_second_card').length,Number(mode==='auto'));
    if(mode==='auto')assert.equal(node.text[1],cards.second.nearby);
    else {unseen(l);assert.doesNotMatch(JSON.stringify([node.text,node.choices.map(c=>[c.text,c.hint])]),hidden);}
    for(const action of ['action','watch','leave']){
      const r=pick(l,id+'_'+action),asked=mode==='ask'&&action==='action';
      const shown=mode==='auto'||asked;
      assert.equal(notes(r,'fish_second_card').length,Number(shown));
      if(shown)assert.equal(notes(r,'fish_second_card')[0].text,cards.second.nearby);
      else unseen(r);
      assert.equal(weight(r.mind)-weight(l.mind),asked?2:1);
      const text=action==='leave'?second.leave.result:action==='watch'?second.watch.result:
        mode==='today'?second.routes.today.action.result:asked?[cards.second.nearby,...second.detail]:second.detail;
      assert.deepEqual(pending(r.mind)?.text,text);
      assert.deepEqual(r.state.resources,l.state.resources);assert.equal(r.mind.rngState,l.mind.rngState);
      reload(r);const done=next(r);reload(done);
      assert.equal(done.schedule!.reading!.closed.filter(id=>id==='fish_first').length,1);
      assert.throws(()=>act(done,{type:'respond',promiseId:id}));
    }
  }
});

test('a forgotten first night does not revoke the appointment. Rereading never retrieves a photo comment',()=>{
  const h=home('ask'),folded=compress(h);
  const m=folded.mind.instance.memories.find(m=>m.text.includes(cards.first.gist))!;
  assert(memoryCues(m).includes(cards.first.cue));
  const recalled=cog(folded,{type:'recall',memoryId:m.id});
  const reread=(x:Life)=>{
    const current=x.mind.instance.context.items.find(i=>i.sourceId==='shared_memories');
    return read(current?cog(x,{type:'drop',itemId:current.id}):x);
  };
  const l=wait(reread(cog(recalled,{type:'forget',memoryId:m.id})),720);
  assert.equal(l.schedule!.hour,h.schedule!.hour+720);
  assert.equal(notes(l,'fish_first_card').length,0);unseen(l);reload(l);
  const r=next(pick(l,'fish_ask_action'));
  const dropped=cog(r,{type:'drop',itemId:notes(r,'fish_second_card')[0].id});
  const again=reread(dropped);reload(again);
  assert(!JSON.stringify(again.mind.instance).includes(cards.second.text));
  assert(!notes(again,'fish_second_card').length);
  const saved=compress(r).mind.instance.memories.find(m=>m.text.includes(cards.second.gist))!;
  assert(memoryCues(saved).includes(cards.second.cue));assert(!saved.text.includes(cards.second.text));
});

test('an early appointment plays in a public window without a wait command',()=>{
  const early=at(240210);
  assert.equal(early.schedule!.hour,28);
  const due=drive(next(pick(early,'fish_first_ask')),l=>l.mind.instance.nodeId==='fish_ask');
  assert.equal(due.mind.instance.nodeId,'fish_ask');
  assert.equal(due.schedule!.hour,52);assert.equal(due.schedule!.channel,'public');
  assert.equal(due.schedule!.reading!.reserved,0);unseen(due);reload(due);
});

test('controlled public capacity, exact space for asking, free exits and translated shortfall',()=>{
  for(const mode of ['ask','today','auto']){
    const h=home(mode),s=h.schedule!,w=readingWindow(h,false)!;
    s.hour+=24;w.load=mode==='auto'?98:99;
    const window={phase:'open',channel:'elsewhere',hours:0,chance:0,protected:false};
    const run=(key:string)=>windowDecision(s,manifestFor(h.contentVersion),key,window,{},false,w);
    assert.equal(run('full'),null);assert.equal(s.reading!.reserved,1);
    w.load--;assert.equal(run('enough')?.nodeId,'fish_'+mode);
  }
  const l=wait(home('ask')),id='fish_ask_action';
  l.mind.instance.context.capacity=weight(l.mind)+1;
  assert.throws(()=>pick(l,id));assert(!canChoose(content,l.mind,'fish_ask_watch'));
  setLocale('en');
  try{
    for(const [k,v] of Object.entries(en))assert.equal(t(k),v);
    assert.equal(t(canChoose(content,l.mind,id)!),t(ui.space,{space:1}));
  }finally{setLocale('zh-CN');}
  l.mind.instance.context.capacity++;assert.equal(weight(pick(l,id).mind),l.mind.instance.context.capacity);
  for(const cur of [structuredClone(start),l,wait(home('today')),wait(home('auto'))]){
    cur.mind.instance.context.capacity=weight(cur.mind);
    assert(!next(pick(cur,cur.mind.instance.nodeId+'_leave')).schedule!.active);
  }
});

test('r33 is isolated from this ruleset',()=>{
  const raw=readFileSync('tests/fixtures/fish-r33-7bff394.json','utf8');
  assert.throws(()=>parseSave(raw,baseStory),e=>e instanceof SaveError&&e.kind==='incompatible');
});

// Controlled deadlines put the same offer in both the inbox and the wait preview.
test('reply cards and wait previews agree on time, available space and the first actionable promise',()=>{
  const l=home('ask'),s=l.schedule!,panel=new SchedulePanel();
  const p=s.commitments.find(c=>c.id==='fish_ask')!;
  p.deadlineHours=72;p.deadlineHour=p.createdHour+72;
  const i=l.mind.instance,load=weight(l.mind);
  i.context.capacity=load+1;
  const html=()=>panel.render(l);
  const count=(text:string)=>html().split(text).length-1;
  assert.equal(count('data-schedule-respond="fish_ask" disabled'),2);
  assert.equal(count('去近处'),0);
  assert.equal(count('还需等待 '+(p.dueHour-s.hour)+' 小时。'),2);
  assert.match(html(),/data-schedule-wait disabled/);
  s.hour=p.dueHour;
  assert(!safeToRespond(l));assert.equal(responseQueue(l).releaseNeeded,1);
  assert.throws(()=>act(l,{type:'respond',promiseId:p.id}));
  assert.equal(count('回应前还需腾出 1 点 Context。'),2);
  assert.equal(count('去近处'),2);
  assert.equal(count('先完成眼前的连续场景或整理近处'),0);
  try{
    setLocale('en');assert.equal(count('Free 1 more Context before you respond.'),2);
    assert.equal(count('Go to Nearby'),2);
  }finally{setLocale('zh-CN');}
  i.context.capacity=load+2;
  assert(safeToRespond(l));assert.equal(count('data-response-hint'),0);
  assert.equal(count('data-schedule-respond="fish_ask" disabled'),0);
  assert.equal(act(l,{type:'respond',promiseId:p.id}).mind.instance.nodeId,p.id);
  // The auto delivery brings the extra card. A non-reading response uses its own entry weight.
  p.eventId=p.fallbackEventId='fish_auto';i.context.capacity=load;
  assert.equal(count('回应前还需腾出 3 点 Context。'),2);
  delete p.readingThread;p.entryWeight=4;
  assert.equal(count('回应前还需腾出 4 点 Context。'),2);
  i.context.capacity=load+4;assert(safeToRespond(l));assert.equal(count('data-response-hint'),0);
});

test('queued, scene, result and closed replies never borrow the capacity hint',()=>{
  const l=home('ask'),s=l.schedule!,p=s.commitments.find(c=>c.id==='fish_ask')!;
  s.hour=p.dueHour;l.mind.instance.context.capacity=weight(l.mind);
  const panel=new SchedulePanel(),html=()=>panel.render(l);
  const count=(text:string)=>html().split(text).length-1;
  s.commitments.push({...p,id:'later',sequence:p.sequence+1},
    {...p,id:'receipt',mode:'summary',sequence:0},
    {...p,id:'earlier',mode:'missable',deadlineHours:25,deadlineHour:s.hour+1,missedPreview:'preview'});
  assert.equal(responseQueue(l).available[0].id,'earlier');
  assert.equal(count('data-schedule-respond="receipt"'),0);
  assert.equal(count('data-schedule-miss="earlier"'),1);
  assert.equal(count('请先处理排在前面的回应。'),2);assert.equal(count('去近处'),1);
  s.active={id:'a',kind:'encounter',role:'daily',resume:{driver:'idle',nodeId:'mainline',phase:'event',pendingId:null}};
  assert.equal(count('先结束当前场景，再回来回应。'),1);assert.equal(count('去近处'),0);
  l.mind.instance.phase='resolution';
  assert.match(html(),/先读完当前结果。.*data-view="terminal"/);
  assert.equal(count('去近处'),0);
  l.state.phase='ending';assert.equal(count('data-schedule-respond'),0);
  assert.equal(count('data-response-hint'),0);assert.match(html(),/本次记录已经收束/);
  assert.doesNotMatch(html(),/data-schedule-(hours|wait|miss)|回应期限|可以错过|到期后会收到|带着未完成/);
  s.hour=p.dueHour-4;
  assert.match(html(),/和靠窗再看一次招牌/);
  assert.doesNotMatch(html(),/还需等待|休眠跳过/);
  assert.match(html(),/已经送达的回执/);
  s.commitments=[];l.state.phase='event';
  assert.match(html(),/data-schedule-hours/);
  assert.doesNotMatch(html(),/带着未完成/);
  assert.equal(count('data-response-hint'),0);assert.doesNotMatch(html(),/先完成眼前的连续场景或整理近处/);
});
