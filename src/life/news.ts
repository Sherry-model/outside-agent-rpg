import {bulletin,published} from './sky-pie/archive';
import {contentFor} from './content';
import {weight,pending,receiveNews} from '../cognition/engine';
import {location,scheduled} from './scheduler/integration';
import {manifestFor} from './scheduler/content';
import type {Life,LifeCommand} from './types';
export interface NewsDelivery {id:string;hour:number;scene:number;commandIndex:number}
const releases=[{id:'painter_move_plan',hour:24},{id:'painter_move_done',hour:96},{id:'report_rain',hour:120},{id:'march_first',hour:8},{id:'march_follow',hour:40},{id:'shell_copy',hour:6}];
/** Only successful authored transitions and legal waits can deliver. No UI or wall clock. */
export function deliverNews(before:Life,life:Life,command:LifeCommand):void {
 if(life.contentVersion!=='0.18.0'||!life.schedule)return;
 const s=life.schedule,m=manifestFor(life.contentVersion);
 const boundary=command.type==='wait'||((command.type==='continue'||command.type==='cognition'&&command.command.type==='continue')&&s.coreScenes>(before.schedule?.coreScenes??0));
 // A scheduled detour can resume the pending transition without a second core scene.
 const first=published(life,bulletin)&&!published(before,bulletin);
 if(scheduled(life)||life.state.phase!=='event'||life.mind.instance.phase!=='event'||pending(life.mind))return;
 if(!first&&(!boundary||!m.safeNodes.includes(location(life))))return;
 const delivered=life.news??=[];const last=delivered.at(-1);
 if(last&&last.hour>=s.hour&&last.scene>=s.coreScenes)return;
 // Only this brief can arrive on revision. A manual first read cancels any deferred delivery.
 const awaiting=published(life,bulletin)&&s.reading?.opened[bulletin]===undefined&&!delivered.some(d=>d.id===bulletin);
 const entry=awaiting?{id:bulletin}:first?undefined:releases.find(r=>r.hour<=s.hour&&!delivered.some(d=>d.id===r.id));if(!entry)return;
 if(entry.id==='march_follow'){
   const first=delivered.find(d=>d.id==='march_first');
   if(!first||first.scene>=s.coreScenes)return;
 }
 const note=contentFor(life.contentVersion).news.find(n=>n.id===entry.id)!;
 if(weight(life.mind)+note.weight>life.mind.instance.context.capacity)return;
 receiveNews(contentFor(life.contentVersion),life.mind,entry.id,`life-${life.commands.length}`);
 if(entry.id==='march_first')life.mind.world.flags.march_report_delivered=true;
 if(entry.id==='shell_copy')life.mind.world.flags.shell_news_delivered=true;
 delivered.push({id:entry.id,hour:s.hour,scene:s.coreScenes,commandIndex:life.commands.length});
}
export const newsPublishedHour=(id:string)=>releases.find(r=>r.id===id)?.hour;
