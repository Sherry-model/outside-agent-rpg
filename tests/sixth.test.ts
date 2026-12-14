import test from 'node:test';
import assert from 'node:assert/strict';
import {baseStory,nextCommand} from './helpers/scheduler';
import {createLife,newReadingAllowed,step} from '../src/life/engine';
import {createSave,parseSave} from '../src/life/saves';
import {contentFor} from '../src/life/content';
import {sixthView} from '../src/life/sixth/profile';
import {weight} from '../src/cognition/engine';
import type {Life} from '../src/life/types';
import copy from '../src/life/sixth/copy.json';

function arrive(posts:string[]) {
  let life=createLife(baseStory,1);
  for(let i=0;i<180&&life.mind.instance.nodeId!=='sixth_question';i++){
    if(newReadingAllowed(life)&&life.schedule!.reading!.opened['sixth_'+posts[0]]===undefined){
      for(const key of posts)life=step(baseStory,life,{type:'read',entryId:'sixth_'+key});
    }
    const command=nextCommand(life,{visitor:false,war:false,ending:'leave_next_step_blank'});
    if(!command)break;
    life=step(baseStory,life,command);
  }
  return life;
}
const pick=(life:Life,key:string)=>step(baseStory,life,{type:'cognition',command:{type:'choose',choiceId:'sixth_'+key,investment:0}});
const next=(life:Life)=>step(baseStory,life,{type:'cognition',command:{type:'continue'}});
const visible=(life:Life)=>sixthView(contentFor(life.contentVersion),life).nodes.find(n=>n.id==='sixth_question')!.choices;
test('each post opens the same chat but only supports its own quotation',()=>{
  assert(!arrive([]).schedule!.seen.includes('sixth_question'));
  for(const [post,own,other] of [['street','night','table'],['mini','table','night']] as const){
    const life=arrive([post]);
    assert.equal(life.mind.instance.nodeId,'sixth_question');
    assert(!visible(life).some(c=>c.id==='sixth_'+other));
    assert.throws(()=>pick(life,other));
    for(const key of ['here','wrong','leave',own] as const){
      const result=pick(life,key);
      assert.deepEqual(result.state.resources,life.state.resources);
      assert.deepEqual(result.mind.instance.hidden,life.mind.instance.hidden);
      assert.equal(result.mind.instance.context.items.at(-1)?.text,copy.event.choices[key].gist);
      if(key==='leave')assert.doesNotMatch(JSON.stringify(result.mind.instance.context),/饭团|透明伞/);
      assert.deepEqual(parseSave(JSON.stringify(createSave(result)),baseStory).life,result);
      assert(next(result).schedule!.reading!.closed.includes('sixth_question'));
    }
    const full=structuredClone(life);
    full.mind.instance.context.capacity=weight(life.mind);
    assert.throws(()=>pick(full,'here'));
    assert(next(pick(full,'leave')).schedule!.reading!.closed.includes('sixth_question'));
    const folded=next(step(baseStory,life,{type:'cognition',command:{type:'compress',investment:0}}));
    const memoryId=folded.mind.instance.memories.find(m=>m.tags.includes('reading_sixth_'+post))!.id;
    assert.throws(()=>pick(folded,own));
    const recalled=step(baseStory,folded,{type:'cognition',command:{type:'recall',memoryId}});
    pick(recalled,own);
    const forgotten=step(baseStory,recalled,{type:'cognition',command:{type:'forget',memoryId}});
    assert.throws(()=>pick(forgotten,own));
    pick(forgotten,'here');
  }
});
test('both reading orders share one entrance, remembering the title cannot answer',()=>{
  for(const posts of [['street','mini'],['mini','street']]){
    let life=arrive(posts);
    assert.equal(life.schedule!.reading!.entrances,1);
    assert.throws(()=>pick(life,'night'));
    assert.throws(()=>pick(life,'table'));
    for(const key of posts)life=step(baseStory,life,{type:'read',entryId:'sixth_'+key});
    pick(life,'night');
    const closed=next(pick(life,'table'));
    assert.deepEqual(closed.schedule!.reading!.closed,['sixth_question']);
    assert.equal(closed.schedule!.reading!.reserved,0);
  }
});
