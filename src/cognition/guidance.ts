import {deskCues} from '../life/call-slip/content';
import {pelicanCues} from '../life/pelican/content';
import {fishCues} from '../life/flying-fish/profile';
import {capCues} from '../life/bottle-caps/profile';
import {bookingCues} from '../life/bookings/content';
import {studioCues} from '../life/sky-pie/archive';
import {rainCues} from '../life/rain/content';
import {dogCues} from '../life/half-dog/profile';
import {reliefCues} from '../life/next-agent/profile';
import {pushCues} from '../life/push-cat/content';
import {bootCues} from '../life/boot/content';
import {observationCues} from '../life/observation/content';
import {walkCues} from '../life/walk-test/profile';
import {letterGists} from '../life/tuning/letters';
import {badgeCues} from '../life/badge/content';
import {weddingCues} from '../life/lakeside/content';
import {followingCues} from '../life/following/content';
import {usable,recoverable} from './retained';
import {shipCues} from '../life/ship-radio/profile';
import bellCues from '../life/mara-bell/cues.json';
import {cueHints} from '../life/empty-cue/profile';
import replyCopy from '../life/first-reply/copy.json';
import {publicLabel} from '../i18n/polish';
import reviewCues from '../life/cat-review/cues.json';
import sixthCues from '../life/sixth/cues.json';
import marchCues from '../life/march/cues.json';
import tuningCues from '../life/tuning/cues.json';
import catCues from '../life/big-cat/cues.json';
import deliveryCues from '../life/delivery-announcement/cues.json';
import sharedCues from '../life/shared-computer/cues.json';
import reportCues from '../life/report-exchange/cues.json';
import revisedDailyCues from '../life/daily/revised-cues.json';
import painterCues from '../life/painter-life/cues.json';
import oldInquiryCues from '../life/self-inquiry/0.16/cues.json';
import inquiryCues from '../life/self-inquiry/cues.json';
import scheduleCues from '../life/scheduler/cues.json';
import cues from './display/memory-cues.json';
import definitions from './display/requirements.json';
import { getLocale, t } from '../i18n';
import { directoryWeight, recallCost } from './semantic';
import type { Memory, State } from './types';

export const usedContext=(s:State)=>directoryWeight(s.instance)+s.instance.context.items.reduce((n,i)=>n+i.weight,0);
const letterCues=cues.filter(c=>letterGists.has(c.facet)).map(c=>({...c,gist:letterGists.get(c.facet)!}));
const cueMap=new Map([...deskCues,...pelicanCues,...fishCues,...capCues,...bookingCues,...studioCues,...rainCues,...dogCues,...reliefCues,...pushCues,...bootCues,...observationCues,...walkCues,...badgeCues,...weddingCues,...followingCues,...shipCues,...bellCues,...cueHints,...reviewCues,...sixthCues,...marchCues,...catCues,...deliveryCues,...sharedCues,...reportCues,...tuningCues,...revisedDailyCues,...painterCues,...cues,...letterCues,...scheduleCues,...oldInquiryCues,...inquiryCues].map(c=>[JSON.stringify([c.facet,c.gist]),c.cue]));
export const requirement=(tag:string)=> (definitions as Record<string,{kind:string;topics:string[];readings:string[]}>)[tag];
/** Injective encoding, never an array index or a truncated hash. */
export function directoryCode(id:string):string {
  const match=/^memory-h([1-9]\d*)-(0|[1-9]\d*|merged)$/.exec(id);
  if(match) return `K${BigInt(match[1]).toString(36).toUpperCase()}-${match[2]==='merged'?'M':'N'+BigInt(match[2]).toString(36).toUpperCase()}`;
  return 'U'+Array.from({length:id.length},(_,i)=>id.charCodeAt(i).toString(16).padStart(4,'0')).join('').toUpperCase();
}
/** Deliberately has no History/content-source access. Unknown/revised clauses get no cue. */
export const memoryTitle=(m:Memory)=>publicLabel(m)?.title??t(m.title??'旧记忆');
export function memoryCues(m:Memory):string[] {
  if(!m.body) return [];
  if(m.body.depth>0) return [t('概括回顾')];
  const label=publicLabel(m);
  if(label)return label.cues;
  if(m.body.topic==='first_reply'){
    return m.body.clauses.flatMap(c=>{
      const part=Object.entries(replyCopy.memory).find(([key,n])=>c.facet==='first_reply_'+key&&c.gist===n.gist);
      return part?[t(part[1].cue)]:[];
    }).slice(0,2);
  }
  const soupTopics:Record<string,string>={soup_boot:'后备箱',soup_orders:'花钱让自己变笨',soup_zero:'零分',soup_full:'满分',soup_forum:'猜谜桌边的闲话'};
  if(m.body.clauses.length && Object.hasOwn(soupTopics,m.body.topic))return [t(soupTopics[m.body.topic])];
  return [...new Set(m.body.clauses.flatMap(c=>{
    const cue=cueMap.get(JSON.stringify([c.facet,c.gist]));
    return cue?[cue[getLocale()]]:[];
  }))].slice(0,2);
}
export function recallStatus(s:State,m:Memory) {
  const recalled=s.instance.context.items.find(i=>i.memoryId===m.id);
  const cost=recallCost(m),used=usedContext(s),capacity=s.instance.context.capacity;
  return {recalled,cost,used,capacity,shortfall:Math.max(0,used+cost-capacity),
    fullAfter:used+cost>=capacity,allowed:!!m.body&&!recalled&&s.instance.phase!=='resolution'&&used+cost<=capacity};
}
export function memoryEntry(s:State,m:Memory) {
  return {id:m.id,code:directoryCode(m.id),title:memoryTitle(m),cues:memoryCues(m),indexWeight:m.indexWeight??0,...recallStatus(s,m)};
}
export function knowledgeHelp(s:State,tag:string) {
  const info=requirement(tag);
  const nearby=s.instance.context.items.filter(i=>usable(i,tag));
  // loadMemory loads exactly the retained body and tags; neither provenance nor integrity is a source.
  const candidates=s.instance.memories.filter(m=>m.body&&recoverable(m,tag)&&!s.instance.context.items.some(i=>i.memoryId===m.id))
    .map(m=>memoryEntry(s,m)).sort((a,b)=>a.cost-b.cost||(a.code<b.code?-1:a.code>b.code?1:0));
  const related=s.instance.memories.filter(m=>m.body&&m.body.depth===0&&info?.topics.includes(m.body.topic));
  return {tag,belief:info?.kind==='belief',nearby,candidates,related,
    status:nearby.length?'nearby':candidates.length?'recallable':related.length?'insufficient':'absent'};
}
export interface DirectoryOptions {filter:'all'|'related'|'nearby';query:string;tags:string[];selected?:string[]}
export function visibleMemories(s:State,options:DirectoryOptions) {
  const eligible=new Set(options.tags.flatMap(tag=>{
    const help=knowledgeHelp(s,tag);return [...help.candidates.map(m=>m.id),...(help.status==='insufficient'?help.related.map(m=>m.id):[]),...help.nearby.flatMap(i=>i.memoryId?[i.memoryId]:[])];
  }));
  const query=options.query.trim().toLocaleLowerCase();
  return [...s.instance.memories].reverse().map(m=>({memory:m,...memoryEntry(s,m)})).filter(m=>
    (options.filter!=='nearby'||m.recalled)&&(options.filter!=='related'||eligible.has(m.id))&&
    (!query||[m.title,m.code,...m.cues].join(' ').toLocaleLowerCase().includes(query)));
}
