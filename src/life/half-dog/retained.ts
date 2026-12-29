import type {ContextItem,Memory,State} from '../../cognition/types';
import {letters,third} from './copy.json';

export const dogTag=(tag:string)=>tag==='dog_original'||tag==='dog_plan';
function original(i:ContextItem){
  if(i.memoryId||!i.tags.includes('dog_original'))return;
  for(const k of ['wait','sync'] as const){
    if(i.id==='dog_mail_'+k&&i.sourceId==='dog_second/dog_second_'+k&&i.text===letters[k].nearby)return k;
  }
}
export function originalLetter(s:State){
  return s.instance.context.items.find(i=>original(i));
}
export function reply(s:State){
  const item=originalLetter(s),key=item&&original(item);
  if(!key)throw Error(third.missing.noExact);
  return third.replyByOriginal[key];
}
function summary(text:string,body:Memory['body']){
  return body?.topic==='dog_second'&&body.depth===0&&text.includes(letters.wait.gist)&&
    body.clauses.some(c=>c.facet==='dog_mail'&&c.gist===letters.wait.gist);
}
export function usable(i:ContextItem,tag:string){
  return i.tags.includes(tag)&&(i.memoryId?tag==='dog_plan'&&summary(i.text,i.meaning):!!original(i));
}
export function recoverable(m:Memory,tag:string){
  return tag==='dog_plan'&&m.tags.includes(tag)&&summary(m.text,m.body);
}
export function pendingLetter(s:State){
  const i=s.instance;
  if(i.nodeId!=='dog_second'||i.phase!=='resolution')return;
  return i.context.items.find(item=>item.historyId===i.pendingId&&original(item));
}
export function missing(s:State,tag:string){
  const {context,memories}=s.instance;
  if(tag==='dog_original')return context.items.some(i=>usable(i,'dog_plan'))?third.missing.gistOnly:third.missing.noExact;
  const coarse=(body:Memory['body'])=>body&&body.depth>0&&body.clauses.some(c=>c.gist===letters.wait.abstract);
  return memories.some(m=>coarse(m.body))||context.items.some(i=>coarse(i.meaning))?third.missing.topicOnly:third.missing.noGist;
}

// Even a pinned original is represented by its retained gist in the life recap.
export function letterGist(i:ContextItem){
  if(original(i))return i.meaning?.clauses.find(c=>c.facet==='dog_mail')?.gist;
}
// The player appendix can show the meeting, but cannot become a backup mailbox.
export function publicResult(id:string,lines:string[]){
  if(id==='dog_second_wait'||id==='dog_second_sync')return lines.slice(0,-3);
  if(id==='dog_third_letter')return lines.filter(line=>!Object.values(third.replyByOriginal).includes(line));
  return lines;
}
