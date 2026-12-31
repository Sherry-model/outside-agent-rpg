import {ui as fishUI} from '../life/flying-fish/copy.json';
import {wage} from '../life/bookings/copy.json';
import {cart,sampleShort} from '../life/rain/rules';
import {returns as rainReturn} from '../life/rain/copy.json';
import {dogTag,missing} from '../life/half-dog/retained';
import {entry as badge,tray} from '../life/badge/copy.json';
import {usable} from './retained';
import {shipTag,missingLine} from '../life/ship-radio/retained';
import {replySpace,ui} from '../life/first-reply/space';
import {materialWeight} from '../life/decision-gap/capacity';
import gapCopy from '../life/decision-gap/copy.json';
import { RESOURCE_KEYS, type Resource } from '../engine/types';
import { directoryWeight } from './semantic';
import type { Choice, Content, State } from './types';

export const isCapacityExit=(content:Content,choice:Choice|undefined)=>(content.version==='0.13.0'||content.version==='0.14.0'||content.version==='0.15.0'||content.version==='0.16.0'||(content.version==='0.17.0'||content.version==='0.18.0'))&&choice?.capacityExempt==='exit';

export type ChoiceBlocker =
  | {kind:'phase'|'capacity'|'missing'|'world'|'limit'; reason:string}
  | {kind:'knowledge'; tag:string; reason:string}
  | {kind:'minimum'; required:number; reason:string}
  | {kind:'resource'; resource:Resource; required:number; reason:string};

/** Shared with the executor. Order retains released canChoose error precedence. */
export function choiceBlockers(content:Content,s:State,id:string,investment=0):ChoiceBlocker[] {
  const issues:ChoiceBlocker[]=[];
  if(s.instance.phase!=='event') issues.push({kind:'phase',reason:'请先读完当前结果。'});
  const used=directoryWeight(s.instance)+s.instance.context.items.reduce((n,i)=>n+i.weight,0);
  const choice=content.nodes.find(n=>n.id===s.instance.nodeId)?.choices.find(c=>c.id===id);
  if(used>=s.instance.context.capacity&&!isCapacityExit(content,choice)&&choice?.id!=='fish_ask_action') issues.push({kind:'capacity',reason:'上下文已满，先整理一次。'});
  if(s.instance.nodeId===cart&&choice&&!choice.capacityExempt&&used<s.instance.context.capacity){
    const missing=sampleShort(used,s.instance.context.capacity);
    if(missing)issues.push({kind:'capacity',reason:missing===1?rainReturn.shortOne:rainReturn.short.replace('{missing}',String(missing))});
  }
  if(id==='fish_ask_action'&&choice){
    const need=(choice.outcome?.inject??[]).reduce((n,item)=>n+item.weight,0);
    const missing=used+need-s.instance.context.capacity;
    if(missing>0)issues.push({kind:'capacity',reason:fishUI.space.replace('{space}',String(missing))});
  }
  const space=replySpace(content,choice,used,s.instance.context.capacity);
  if(space?.missing&&used<s.instance.context.capacity)issues.push({kind:'capacity',reason:ui.load.replace('{weight}',String(space.weight)).replace('{missing}',String(space.missing))});
  if(s.instance.nodeId==='gap_material'&&(id==='gap_public'||id==='gap_private')&&used<s.instance.context.capacity&&used+materialWeight(s,id)>s.instance.context.capacity)
    issues.push({kind:'capacity',reason:gapCopy.ui.capacity});
  if(!choice) return [...issues,{kind:'missing',reason:'没有这项选择。'}];
  if(id==='badge_take'&&s.instance.resources.Compute>=100) issues.push({kind:'limit',reason:tray.cap});
  if(choice.requiresWorldFlag&&!s.world.flags[choice.requiresWorldFlag]) issues.push({kind:'world',reason:id==='wage_collect'&&content.version==='0.18.0'?wage.passing.wage_collect.blocked:'这段实际经历尚未发生。'});
  if(choice.requiresTag&&!s.instance.context.items.some(i=>usable(i,choice.requiresTag!))) issues.push({kind:'knowledge',tag:choice.requiresTag,reason:dogTag(choice.requiresTag)?missing(s,choice.requiresTag):shipTag(choice.requiresTag)?missingLine(s,choice.requiresTag):'当前上下文没有这条线索；可以检查留下的记忆。'});
  if(s.instance.resources.Compute<(choice.minCompute??0)) issues.push({kind:'minimum',required:choice.minCompute!,reason:`Compute 至少需要 ${choice.minCompute}，以保留运行余量。`});
  for(const resource of RESOURCE_KEYS) {
    const required=(choice.costs?.[resource]??0)+(resource==='Compute'&&choice.check?investment:0);
    if(s.instance.resources[resource]<required) issues.push({kind:'resource',resource,required,reason:id==='badge_buy'?badge.short:'当前资源不足。'});
  }
  return issues;
}
