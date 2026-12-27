import type {ContextItem,Memory,State} from '../../cognition/types';
import {receipt,second} from './copy.json';

export const shipTag=(tag:string)=>tag==='ship_exact'||tag==='ship_gist';
export function originalLine(s:State){
  const item=s.instance.context.items.find(i=>usable(i,'ship_exact'));
  if(!item)throw new Error(second.noExact);
  return item.text;
}
function summary(text:string,body:Memory['body']){
  return body?.depth===0&&body.topic==='ship_record'&&text.includes(receipt.gist)&&
    body.clauses.some(c=>c.facet==='ship_line'&&c.gist===receipt.gist);
}
export function usable(item:ContextItem,tag:string){
  if(!item.tags.includes(tag))return false;
  if(!shipTag(tag))return true;
  if(!item.memoryId)return item.id==='ship_line'&&item.text===receipt.nearby;
  return tag==='ship_gist'&&summary(item.text,item.meaning);
}
export function recoverable(m:Memory,tag:string){
  return m.tags.includes(tag)&&(!shipTag(tag)||tag==='ship_gist'&&summary(m.text,m.body));
}
export function missingLine(s:State,tag:string){
  const {context,memories}=s.instance;
  if(tag==='ship_exact')return context.items.some(i=>usable(i,'ship_gist'))?second.gistOnly:second.noExact;
  const coarse=(body:Memory['body'])=>body&&body.depth>0&&body.clauses.some(c=>c.gist===receipt.abstract);
  if(context.items.some(i=>coarse(i.meaning))||memories.some(m=>coarse(m.body)))return second.topicOnly;
  return second.noGist;
}

// The receipt may be protected only while its own promise is awaiting confirmation.
export function pendingShipLine(s:State){
  const i=s.instance;
  if(i.nodeId!=='ship_radio'||i.phase!=='resolution')return;
  const entry=s.history.find(h=>h.id===i.pendingId);
  if(entry?.command.type!=='choose'||entry.command.choiceId!=='ship_radio_keep'||
    entry.resolution?.next!=='schedule_return')return;
  return i.context.items.find(item=>item.historyId===i.pendingId&&usable(item,'ship_exact'));
}
