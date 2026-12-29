import type {Choice,State} from '../../cognition/types';
import {knowledgeHelp,usedContext} from '../../cognition/guidance';
import {tr} from '../../i18n';
import {board} from './board';
import {first,second,third,letters} from './copy.json';
import {originalLetter,missing} from './retained';

const ears=(s:State)=>s.world.flags.dog_ears_up?'prick':'flop';
const mail=(text:string)=>'<blockquote class="dog-mail">'+tr(text)+'</blockquote>';
function prose(lines:string[],after:Record<number,string>){
  return lines.map((line,i)=>{
    const copy=line===letters.wait.nearby||line===letters.sync.nearby?mail(line):
      '<p'+(/^(?:(?:左|右)格　)?00:/.test(line)?' class="dog-beat"':'')+'>'+tr(line)+'</p>';
    return copy+(after[i]??'');
  }).join('');
}
export function dogLines(s:State,lines:string[]){
  return s.instance.nodeId==='dog_second'?[second.opening[ears(s)],...lines]:lines;
}
export function dogOpening(s:State,lines:string[]){
  const ear=ears(s);
  switch(s.instance.nodeId){
    case 'dog_first':return prose(lines,{3:board(first.alt[0],'half')});
    case 'dog_second':return prose(dogLines(s,lines),{
      0:board(second.earAlt[ear],'still',ear),3:board(second.alt[0],'early',ear),4:board(second.alt[0],'bark',ear)});
    default:return prose(lines,{0:board(third.alt[0],'half'),2:board(third.alt[0],'half')});
  }
}
export function dogResult(s:State,lines:string[]){
  const cmd=s.history.find(h=>h.id===s.instance.pendingId)?.command;
  if(cmd?.type!=='choose')return prose(lines,{});
  const ear=ears(s),a=first.choices,b=second.choices,c=third.choices;
  switch(cmd.choiceId){
    case 'dog_first_handle':return prose(lines,{1:board(a.handle.alt[0],'door')});
    case 'dog_first_flop':
    case 'dog_first_prick':{
      const offset=ear==='prick'?1:0;
      return prose(lines,{[2+offset]:board(a[ear].alt[0],'bark',ear),[4+offset]:board(a[ear].alt[1],'wag',ear)});
    }
    case 'dog_second_wait':return prose(lines,{1:board(b.wait.alt[0],'bark',ear),5:board(b.wait.alt[0],'early',ear)});
    case 'dog_second_sync':return prose(lines,{1:board(b.sync.alt[0],'together',ear),3:board(b.sync.alt[0],'wag',ear)});
    case 'dog_second_end':return prose(lines,{2:board(b.end.alt[0],'sleep',ear)});
    case 'dog_third_letter':{
      const key=lines[3]===third.replyByOriginal.wait?'wait':'sync';
      return prose(lines,{3:board(third.replyAltByOriginal[key],key==='wait'?'window':'triangle',ear),5:board(c.letter.alt[0],'mixed')});
    }
    case 'dog_third_plan':return prose(lines,{2:board(c.plan.alt[0],'swap'),5:board(c.plan.alt[0],'answer')});
    case 'dog_third_middle':return prose(lines,{4:board(c.middle.alt[0],'long',ear)});
    case 'dog_third_apart':return prose(lines,{3:board(c.apart.alt[0],'apart')});
    default:return prose(lines,{});
  }
}
export function dogLabel(s:State,c:Choice){
  if(c.requiresTag&&knowledgeHelp(s,c.requiresTag).status!=='nearby')
    return c.requiresTag==='dog_original'?third.missing.blockedExact:third.missing.blockedPlan;
  return c.text;
}
export function dogHelp(s:State,c:Choice){
  const tag=c.requiresTag,copy=third.missing;
  let html='';
  if(tag){
    const h=knowledgeHelp(s,tag);
    if(h.status==='nearby'){
      if(tag==='dog_original')html=mail(originalLetter(s)!.text);
    }else if(h.status==='recallable'){
      const m=h.candidates[0];
      html='<p>'+tr(m.shortfall?copy.space:copy.recall,{space:m.shortfall,cue:tr(letters.wait.cue)})+'</p>'+
        `<button class="text-button" data-help-recall="${m.id}" data-help-tag="${tag}" data-help-choice="${c.id}" ${m.allowed?'':'disabled'}>${tr(m.fullAfter?'仅回想摘要':'回想这条')}</button>`;
      if(m.fullAfter&&!m.shortfall)html+='<p>'+tr('回想后将满载，继续行动还需腾出至少 1 Context。')+'</p>';
    }else html='<p>'+tr(missing(s,tag))+'</p>';
  }
  const space=usedContext(s)+1-s.instance.context.capacity;
  if(!c.capacityExempt&&space>0)html+='<p>'+tr(s.instance.nodeId==='dog_third'?copy.capacity:'近处放不下，需先腾出 {count} Context。',{space,count:space})+'</p>';
  return html?'<aside class="choice-help">'+html+'</aside>':'';
}
