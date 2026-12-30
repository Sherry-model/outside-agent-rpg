import {job,wage} from '../life/bookings/copy.json';
import {mara} from './polish-1219.json';
import {getLocale,t} from './index';
import copy from './four-polish.json';
import original from '../life/decision-gap/copy.json';
import type {HistoryEntry,Memory} from '../cognition/types';

export {copy};
type Pair={zh:string;en:string};
export function wording(pair:Pair,values:Record<string,number|string>={}){
  return pair[getLocale()==='en'?'en':'zh'].replace(/\{(\w+)\}/g,(raw,key)=>Object.hasOwn(values,key)?String(values[key]):raw);
}
const initial=new Map(['note_A','note_B','note_unknown'].map(key=>{
  const k=key as 'note_A'|'note_B'|'note_unknown';
  return [original.initial[k],copy.gap[k]] as const;
}));

// Called with retained text only. No payment reconstruction from current resources or History.
export function retainedText(line:string){
  const note=initial.get(line);
  if(note)return wording(note);
  const match=copy.mara.rows.find(row=>row.old.zh===line);
  return match?wording(match.display,{settlement:wording(copy.mara.settled)}):t(line);
}
export function resultLine(line:string,entry?:HistoryEntry){
  if((entry?.sourceId==='days_wage/wage_collect'&&line===wage.accepted.wage_collect.result)
    ||(entry?.sourceId==='days_job/job_accept'&&line===job.job_accept.result.at(-1)))
    return t(line)+' · Compute +'+(entry.changes.resources.Compute??0);
  if(line==='你沿着用过的连接接入画板。')return wording(copy.transition.daily_open_painter);
  const match=copy.mara.rows.find(row=>row.old.zh===line);
  if(!match||!entry||!/^pg_e04_(live|prepared|unprepared)\/pg_e04_(chat|rest|receipt)$/.test(entry.sourceId))
    return match?retainedText(line):line;
  // This choice has no costs or other grants. A zero change is omitted by record().
  const received=entry.changes.resources.Compute??0;
  return wording(match.display,{settlement:received===8?wording(mara.actualFull):wording(copy.mara.actual,{received,excluded:8-received})});
}
export function pendingTitle(p:{id:string;title:string}){
  return p.id==='gap_return'?wording(copy.gap.pending):p.title;
}
export function publicLabel(m:Memory){
  const body=m.body;
  if(!body||body.depth!==0||body.topic!=='public'||!body.clauses.length)return;
  const hits=copy.directory.filter(row=>body.clauses.some(c=>c.facet===row.facet&&c.gist===row.gist));
  if(hits.length!==body.clauses.length)return;
  const cat=hits[0].facet.includes('_cat_');
  if(!hits.every(h=>h.facet.includes('_cat_')===cat))return;
  const primary=hits.find(h=>h.facet.startsWith('days_'))??hits.find(h=>h.gist.includes('猫课程')||h.gist.includes('服务说明'))??hits[0];
  return {title:wording(primary.title),cues:hits.map(h=>wording(h.cue)).slice(0,2)};
}
