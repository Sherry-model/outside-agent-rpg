import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory} from './helpers/scheduler';
import {createLife,step} from '../src/life/engine';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import type {Life,LifeCommand} from '../src/life/types';
import {contentFor} from '../src/life/content';
import {receiptActions} from '../src/life/ship-radio/display';
import {receipt,pinPrompt} from '../src/life/ship-radio/copy.json';
import {letterGists} from '../src/life/tuning/letters';
import {memoryCues} from '../src/cognition/guidance';
import {weight} from '../src/cognition/engine';
import {nearPanel} from '../src/cognition/panels';
import {setLocale,t} from '../src/i18n';
import {contextText} from '../src/i18n/memory';
import type {Memory} from '../src/cognition/types';

const act=(l:Life,c:LifeCommand)=>step(baseStory,l,c);
const swap=(l:Life)=>act(l,{type:'pin-ship-receipt'});
const next=(l:Life)=>act(l,{type:'cognition',command:{type:'continue'}});
const toggle=(l:Life,itemId:string)=>act(l,{type:'cognition',command:{type:'pin',itemId}});
const recall=(l:Life,memoryId:string)=>act(l,{type:'cognition',command:{type:'recall',memoryId}});
const pick=(l:Life,choiceId:string)=>act(l,{type:'cognition',command:{type:'choose',choiceId,investment:0}});
const reload=(l:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(l)),baseStory).life,l);
const pins=(l:Life)=>l.mind.instance.context.items.filter(i=>i.pinned).map(i=>i.id);
const content=contentFor('0.18.0');
// Reissue the original inputs on a new instance. Never load or relabel the old snapshot.
const old=readFileSync('tests/fixtures/ship-r21-7d27aa1.json','utf8');
const {seed,commands}=JSON.parse(old).life as Life;
const start=commands.slice(0,-1).reduce(act,createLife(baseStory,seed));
const keep=(l:Life)=>pick(l,'ship_radio_keep');
const promised=keep(start);

test('natural step 62 keeps the same failed compression and schedule on either return',()=>{
  assert.throws(()=>parseSave(old,baseStory),e=>e instanceof SaveError&&e.kind==='incompatible');
  assert.equal(weight(start.mind),97);assert.equal(weight(promised.mind),99);
  const plain=next(promised),changed=swap(promised);
  for(const l of [plain,changed]){
    assert.equal(l.commands.length,62);
    assert.equal(l.mind.instance.nodeId,'pg_e16_backup_none');
    assert.equal(l.schedule!.commitments.filter(p=>p.id==='ship_check').length,1);
    assert.equal(l.autoCompression!.receipt!.before,104);
    assert.equal(l.autoCompression!.receipt!.roll.value,97);
    assert.equal(l.autoCompression!.receipt!.roll.result,'fumble');
    assert.throws(()=>swap(l));reload(l);
  }
  assert.deepEqual(changed.schedule,plain.schedule);
  assert.equal(changed.mind.rngState,plain.mind.rngState);
  assert.deepEqual(changed.state.resources,plain.state.resources);
  assert.deepEqual(pins(plain),['badge_owner']);assert.deepEqual(pins(changed),['ship_line']);
  assert(!plain.mind.instance.context.items.some(i=>i.id==='ship_line'));
  assert(plain.mind.instance.memories.some(m=>m.tags.includes('ship_gist')));
  assert.equal(changed.commands.at(-1)!.type,'pin-ship-receipt');
  const tampered=createSave(changed);tampered.life.commands[61]=plain.commands[61];
  assert.throws(()=>parseSave(JSON.stringify(tampered),baseStory),e=>e instanceof SaveError&&e.kind==='replay');
});

test('a single pending receipt is the only exception, never a general resolution pin',()=>{
  for(const l of [start,pick(start,'ship_radio_now'),pick(start,'ship_radio_leave'),createLife(baseStory,1)]){
    assert.equal(receiptActions(l.mind),'');assert.throws(()=>swap(l));
  }
  assert.throws(()=>toggle(promised,'ship_line'));
  assert.throws(()=>toggle(promised,'badge_owner'));
  const panel=nearPanel(promised.mind,content,0);
  assert.equal(panel.split('data-act="back-to-receipt"').length,2);
  assert.match(panel,/data-cog-pin="ship_line"[^>]+disabled/);
  const manual=act(promised,{type:'configure-compression',enabled:false,investment:0});
  const changed=swap(manual);
  assert.deepEqual(pins(changed),['ship_line']);
  assert(changed.mind.instance.context.items.some(i=>i.id==='badge_owner'&&!i.pinned));
  const freed=toggle(changed,'ship_line');
  const lost=next(act(freed,{type:'cognition',command:{type:'compress',investment:0}}));
  assert(!lost.mind.instance.context.items.some(i=>i.id==='ship_line'));reload(lost);
});

test('empty slot and a full pending receipt with a recalled pin use only visible text',()=>{
  const empty=toggle(start,'badge_owner'),open=keep(empty);
  assert(!receiptActions(open.mind).includes('old-pin'));
  assert.deepEqual(pins(next(open)),[]);assert.deepEqual(pins(swap(open)),['ship_line']);
  const [a,b]=empty.mind.instance.memories;
  const freed=act(empty,{type:'cognition',command:{type:'drop',itemId:'pie_notice'}});
  const occupied=toggle(recall(recall(freed,a.id),b.id),'recall-'+a.id);
  const full=keep(occupied);
  assert.equal(weight(full.mind),100);
  const item=full.mind.instance.context.items.find(i=>i.pinned)!;
  try{
    for(const lang of ['zh-CN','en'] as const){
      setLocale(lang);
      const html=receiptActions(full.mind);
      assert(html.includes(t(pinPrompt.replace)));
      assert(html.includes(contextText(item)));
      assert(!html.includes(t(receipt.nearby)));
    }
  }finally{setLocale('zh-CN')}
  assert.deepEqual(pins(next(full)),[item.id]);
  const changed=swap(full);assert.deepEqual(pins(changed),['ship_line']);reload(full);reload(changed);
});

test('pin preview stops at a sentence or a whole English word from the visible recall',()=>{
  const memory=start.mind.instance.memories.find(m=>m.text.includes('同一个服务页修订'))!;
  const recalled=keep(toggle(recall(toggle(start,'badge_owner'),memory.id),'recall-'+memory.id));
  const preview=(l:Life)=>receiptActions(l.mind).match(/class="old-pin".*?<p>(.*?)<\/p>/s)![1];
  try{
    assert.match(preview(promised),/。$/);
    setLocale('en');
    assert.match(preview(promised),/\.$/);
    const item=recalled.mind.instance.context.items.find(i=>i.pinned)!;
    const excerpt=preview(recalled);
    assert.ok(excerpt.endsWith('…'));
    assert.ok(contextText(item).startsWith(excerpt.slice(0,-1)+' '));
  }finally{setLocale('zh-CN')}
});

test('production D and Fable notes match their own clauses, directory cues and English',()=>{
  const notes=content.nodes.flatMap(n=>[...n.inject??[],...n.choices.flatMap(c=>c.outcome?.inject??[])]);
  assert.equal(letterGists.size,42);
  const sample=start.mind.instance.memories[0];
  for(const [id,gist] of letterGists){
    const note=notes.find(i=>i.id===id)!;
    assert.equal(note.text,gist,id);
    assert.deepEqual(note.meaning,content.semantic!.sources[id]);
    assert.equal(note.meaning!.clauses[0].gist,gist);
    const m:Memory={...sample,body:note.meaning};
    assert(memoryCues(m).length,id);
    try{setLocale('en');assert.doesNotMatch(t(gist)+memoryCues(m).join(),/[一-龥]/,id)}
    finally{setLocale('zh-CN')}
  }
  const platform=start.mind.instance.memories.find(m=>m.body?.clauses.some(c=>c.facet==='idle_learn_result'))!;
  try{setLocale('en');assert(memoryCues(platform).includes('Old platform notice'))}finally{setLocale('zh-CN')}
  const idle=content.nodes.find(n=>n.id==='chance_idle')!.choices.find(c=>c.id==='idle_learn')!.outcome!;
  assert.match(idle.text[0],/末班.*下一班/);
  const note=idle.inject!.find(i=>i.id==='idle_learn_result')!;
  assert.equal(note.text,idle.text[0]);assert.deepEqual(memoryCues({...sample,body:note.meaning}),['旧站台公告']);
});
