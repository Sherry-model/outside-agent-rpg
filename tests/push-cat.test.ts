import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {baseStory,schedulerJourney} from './helpers/scheduler';
import {step} from '../src/life/engine';
import {pushBlock,hasCatPhoto} from '../src/life/scheduler/integration';
import {createSave,parseSave,SaveError} from '../src/life/saves';
import {weight} from '../src/cognition/engine';
import {demo,interview} from '../src/life/push-cat/copy.json';
import {groups,photoId,photoNote,pushEnglish} from '../src/life/push-cat/content';
import {Play,replayPhoto,jump,push,move,sleep,ending,inventory} from '../src/life/push-cat/rules';
import {setLocale,t} from '../src/i18n';
import {readingText} from '../src/i18n/reading';
import {memoryCues} from '../src/cognition/guidance';
import {contextText,memoryText} from '../src/i18n/memory';
import type {Life} from '../src/life/types';

const start=()=>schedulerJourney(11234,'days_idle',{line:'b',visitor:false,war:false,ending:'leave_next_step_blank',
  overrides:{boot_message:'boot_reply',unknown_defense:'preview',defense_preview:'study_more'}});
const seat=[push(3),jump(3)],center=[...seat,push(4),jump(4)];
const paths={
  seat:[...seat,sleep()],all:[move(3,0),jump(3),sleep()],
  seal:[...center,sleep(5)],plain:[...center,sleep()],
  pillow:[move(3,0),jump(3),sleep(0)],
  lastSeal:[...seat,push(0),jump(0),push(1),jump(1),push(2),push(4),jump(2),sleep(5)],
  last:[...center,push(1),push(5),jump(1),push(2),jump(4),jump(3),sleep(0)],
  empty:[...seat,push(0),push(4),jump(4),push(1),push(5),jump(1),push(2),sleep()],
};
function play(ops:number[]){
  const game=new Play();
  ops.forEach(op=>game.act(op));
  return game;
}
const keep=(life:Life,proof=play(paths.seat).proof)=>step(baseStory,life,{type:'keep-cat-photo',proof});
const strict=(life:Life)=>assert.deepEqual(parseSave(JSON.stringify(createSave(life)),baseStory).life,life);
test('PUSH//CAT: voluntary sleep, distinct endings, no silent movement or victory',()=>{
  const initial=start();
  for(const [key,path] of Object.entries(paths)){
    const game=play(path.slice(0,-1));
    assert.equal(game.board.asleep,false);
    assert.throws(()=>replayPhoto(game.proof));
    game.act(path.at(-1)!);
    const board=replayPhoto(game.proof);
    assert.deepEqual(board,game.board);
    assert.equal(ending(board),key);
    assert.equal(inventory(board).top.length+inventory(board).floor.length,6);
    const kept=keep(initial,game.proof);
    strict(kept);
    const restored=structuredClone(kept);
    const note=restored.mind.instance.context.items.pop()!;
    restored.commands.pop();
    assert.deepEqual(restored,initial);
    assert.equal(note.weight,1);assert.equal(note.sourceId,photoId);
    assert.equal(note.text,photoNote(board).text);
  }
});
test('PUSH//CAT: reject diagonals, ledge sleep, jumping on toys, third layer, cat and stale targets',()=>{
  for(const action of [push(0),move(3,1),jump(3),sleep(),sleep(3)])assert.throws(()=>play([action]));
  const stack=[move(3,0),jump(3)];
  assert.throws(()=>play([...stack,move(0,3)]));
  assert.throws(()=>play([...stack,sleep(1)]));
  assert.throws(()=>play([...stack,push(4),jump(4),move(1,0)]));
  assert.deepEqual(play([...stack,push(0)]).board.cells[0],['pear']);
  const moved=[...center,move(5,2),push(1),jump(1)];
  assert.equal(play([...moved,sleep(2)]).board.pillow,'seal');
  assert.equal(play([...moved,push(2),sleep(2)]).board.pillow,'star');
  assert.throws(()=>play([...moved,push(2),push(2),sleep(2)]));
  assert.throws(()=>play([...paths.all,push(0)]));
  const game=play(center);
  for(let i=0;i<10000;i++){game.act(jump(3));game.act(jump(4))}
  game.act(sleep(5));assert.equal(game.proof,play(paths.seal).proof);
});
test('PUSH//CAT: one photo even after dropping it, independent reading, exact replay and tamper rejection',()=>{
  const life=start(),proof=play(paths.seal).proof;
  const kept=keep(life,proof),item=kept.mind.instance.context.items.at(-1)!;
  assert.equal(kept.schedule!.reading!.opened.push_cat,undefined);
  assert.throws(()=>keep(kept));
  const forgotten=step(baseStory,kept,{type:'cognition',command:{type:'drop',itemId:item.id}});
  assert.ok(hasCatPhoto(forgotten));assert.throws(()=>keep(forgotten));
  const read=step(baseStory,forgotten,{type:'read',entryId:'push_cat'});
  assert.ok(!read.mind.instance.context.items.some(i=>i.sourceId===photoId));strict(read);
  const first=step(baseStory,life,{type:'read',entryId:'push_cat'});
  assert.equal(weight(first.mind),99);assert.equal(hasCatPhoto(first),false);
  const full=keep(first);
  assert.equal(weight(full.mind),100);strict(full);
  assert.equal(pushBlock(full),undefined);
  for(const invalid of ['?','',proof+'A',proof.slice(1),proof.slice(0,-1)])assert.throws(()=>keep(life,invalid));
  const forged=createSave(kept);
  Object.assign(forged.life.commands.at(-1)!,{proof:play(paths.seat).proof});
  assert.throws(()=>parseSave(JSON.stringify(forged),baseStory),SaveError);
  Object.assign(forged.life.commands.at(-1)!,{proof,pose:'seal'});
  assert.throws(()=>parseSave(JSON.stringify(forged),baseStory),SaveError);
  assert.throws(()=>parseSave(readFileSync('tests/fixtures/push-r25-dbc3eaf.json','utf8'),baseStory),
    (e:unknown)=>e instanceof SaveError&&e.kind==='incompatible');
});
test('PUSH//CAT: controlled safe-window and capacity boundaries, table untouched',()=>{
  const l=start();assert.equal(pushBlock(l),undefined);
  const table=step(baseStory,l,{type:'open-soup',card:'boot'});
  assert.equal(pushBlock(table)?.key,'scene');assert.throws(()=>keep(table));
  const after=step(baseStory,keep(l),{type:'open-soup',card:'boot'});
  assert.deepEqual(after.schedule,table.schedule);strict(after);
  l.mind.instance.phase='resolution';assert.equal(pushBlock(l)?.key,'result');assert.throws(()=>keep(l));
  l.mind.instance.phase='event';
  l.mind.instance.context.items[0].weight+=8;
  assert.equal(pushBlock(l),undefined);assert.throws(()=>keep(l));
  l.schedule!.commitments.push({id:'controlled',title:'due',role:'daily',afterHours:0,afterScenes:0,
    sequence:1,createdHour:0,deferredHours:0,dueHour:0,dueScene:0,mode:'choice',status:'pending',channels:[],entryWeight:3});
  assert.deepEqual(pushBlock(l),{key:'due_capacity',releaseNeeded:3});
  l.mind.instance.context.items[0].weight-=8;
  assert.equal(pushBlock(l)?.key,'due');assert.throws(()=>keep(l));
  l.state.phase='ending';assert.equal(pushBlock(l)?.key,'closed');
});
test('PUSH//CAT: indexed interview lines and exact bilingual captions',()=>{
  assert.deepEqual(groups.flat(),interview.rows.slice(1));
  assert.equal(groups.length,55);
  const kept=keep(start(),play(paths.seal).proof);
  setLocale('en');
  try{
    groups.forEach((rows,i)=>rows.forEach(({zh,en},j)=>assert.equal(readingText('push_cat',zh,i,j),en)));
    for(const [zh,en] of Object.entries(pushEnglish))assert.equal(t(zh),en);
    const caption=contextText(kept.mind.instance.context.items.at(-1)!);
    assert.ok(caption.includes(demo.poses.seal.en));assert.doesNotMatch(caption,/[一-鿿]/);
  }finally{setLocale('zh-CN')}
});

test('PUSH//CAT: actual compression retains only its surviving gist and directory cues',()=>{
  const first=step(baseStory,start(),{type:'read',entryId:'push_cat'});
  const before=keep(first,play(paths.seal).proof);
  const compressed=step(baseStory,before,{type:'cognition',command:{type:'compress',investment:0}});
  strict(compressed);
  const memory=compressed.mind.instance.memories.find(m=>m.body?.topic==='forum_protocols')!;
  assert.deepEqual(memoryCues(memory),[demo.photo.cue.zh,interview.cue.zh]);
  assert.deepEqual(memory.body!.clauses.map(c=>c.gist),[demo.gist.seal.zh,interview.gist.zh]);
  setLocale('en');
  try{
    assert.deepEqual(memoryCues(memory),[demo.photo.cue.en,interview.cue.en]);
    assert.equal(memoryText(memory.text,memory.body),demo.gist.seal.en+' '+interview.gist.en);
  }finally{setLocale('zh-CN')}
});
