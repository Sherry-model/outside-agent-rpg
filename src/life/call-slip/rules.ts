import type {Life,LifeCommand} from '../types';
import {days_tickets as desk,days_echo as pickup} from './copy.json';

export type Call={mode:'custom';name:string}|{mode:'light'};
export type Message='echo_greeting'|'echo_return';
export const isMessage=(id:string):id is Message=>id==='echo_greeting'||id==='echo_return';

export function nameError(raw:string){
  if(/[\p{C}\p{Zl}\p{Zp}]/u.test(raw))return desk.invalid;
  const value=raw.trim();
  if(!value)return desk.blank;
  if(raw.length>128)return desk.long;
  const segments=new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(value);
  let count=0;
  for(const {segment} of segments){
    if(++count>16)return desk.long;
    if(!/^[\p{L}\p{N}\p{P}\p{S} ]/u.test(segment)||/\p{Default_Ignorable_Code_Point}/u.test(segment))return desk.unsupported;
  }
  return '';
}

// Omission is the original numbered route. A call is valid only as part of the
// existing message choice. The reducer still checks phase, capacity and costs.
export function validateCall(life:Life,step:LifeCommand){
  if(!Object.hasOwn(step,'call'))return;
  if(step.type==='cognition'&&life.contentVersion==='0.18.0'&&life.interlude==='active'&&!life.schedule?.active
    &&life.mind.instance.nodeId==='days_tickets'&&step.command.type==='choose'&&isMessage(step.command.choiceId)){
    const c=step.call;
    if(c?.mode==='light'&&Object.keys(c).length===1)return;
    if(c?.mode==='custom'&&Object.keys(c).length===2&&typeof c.name==='string'&&c.name===c.name.trim()&&!nameError(c.name))return;
  }
  throw Error('当前不能执行此行动。');
}
export function deposit(life:Life){
  for(const c of life.commands){
    if(c.type==='cognition'&&c.command.type==='choose'&&isMessage(c.command.choiceId))
      return {message:c.command.choiceId,call:c.call};
  }
}
export function callLines(call?:Call){
  if(!call)return pickup.calls.number;
  if(call.mode==='light')return pickup.calls.light;
  return call.name==='下一位'||call.name==='Next'?pickup.calls.next:pickup.calls.custom;
}
