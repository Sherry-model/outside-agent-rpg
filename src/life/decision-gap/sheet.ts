import type {Life} from '../types';
import type {NoteTemplate} from '../../cognition/types';
import c from './copy.json';
import {transact,type DecisionSheet,type LaterAnswer,type Plan} from './transaction';
import {initialAnswers,plans} from './content';
import {gapSummary} from './posts';
import {materialWeight} from './capacity';
import {pending,weight} from '../../cognition/engine';

export const delivered=(life:Life)=>!!life.decisionSheet?.receipt&&life.schedule?.commitments.some(p=>p.id==='gap_return'&&p.status==='delivered');
export const fill=(template:string,values:Record<string,string|number>)=>template.replace(/\{(\w+)\}/g,(token,key)=>String(values[key]??token));
export function fields(sheet:DecisionSheet){
  const values=c.ui.answer_values;
  const after={A:sheet.initial==='A'?values.afterAStill:values.afterANow,B:values.afterB,unknown:values.afterUnknown,no_reason:values.afterNoReason,unanswered:values.afterUnanswered};
  return {initialAnswer:sheet.initial==='A'?values.initialA:sheet.initial==='B'?values.initialB:values.initialUnknown,
    plan:sheet.receipt!.plan,afterAnswer:after[sheet.after??'unanswered']};
}
function evidence(life:Life,id:string,text:string,abstract:string,sourceLabel:string,facet=id,amount=1){
  const note:NoteTemplate={id,text,sourceLabel,weight:amount,tags:[],confidence:'HIGH',
    meaning:{topic:facet==='gap_actual'?'gap_experiment':facet,depth:0,clauses:[{facet,gist:text,abstract,epistemic:facet==='gap_actual'?'observed':'reported',priority:2,tags:[]}]}};
  life.mind.instance.context.items.push({...note,id:id+'-'+life.commands.length,pinned:false,sourceId:id,historyId:'life-'+life.commands.length});
}
export function recordChoice(before:Life,life:Life,id:string){
  if(!id.startsWith('gap_'))return;
  const sheet=life.decisionSheet;
  for(const initial of initialAnswers)if(id==='gap_assess_'+initial.toLowerCase()){life.decisionSheet={initial};return;}
  if(!sheet)return;
  for(const plan of plans)if(id===('gap_buy_'+sheet.initial+'_'+plan).toLowerCase()){
    if(sheet.receipt)throw new Error(c.purchase.already_settled);
    const receipt=sheet.receipt=transact(plan,before.mind.instance.resources.Compute);
    evidence(life,'gap_actual_'+plan,fill(c.transaction.note,receipt),c.transaction.abstract,c.ui.source_labels.actual,'gap_actual');
    return;
  }
  if(!sheet.receipt)return;
  const prefix=('gap_after_'+sheet.initial+'_'+sheet.receipt.plan+'_').toLowerCase();
  if(id.startsWith(prefix)){
    const value=id.slice(prefix.length);
    sheet.after=value==='a'?'A':value==='b'?'B':value as LaterAnswer;
    pending(life.mind)!.text.push(fill(c.reassessment.three_stage_receipt,fields(sheet)));
    return;
  }
  if(id!=='gap_private'&&id!=='gap_public')return;
  if(!delivered(life))throw new Error(c.ui.private_unavailable);
  const cost=materialWeight(life.mind,id);
  if(weight(life.mind)+cost>life.mind.instance.context.capacity)throw new Error(c.ui.capacity);
  if(!cost)return;
  if(id==='gap_private')evidence(life,'gap_returned',fill(c.returned.note,fields(sheet)),c.returned.abstract,c.returned.source,'gap_returned',cost);
  else evidence(life,gapSummary.id,gapSummary.contextText,c.public_summary.abstract,gapSummary.source,'reading_'+gapSummary.id,cost);
}
export function retainedRows(life:Life){
  const sheet=life.decisionSheet!;
  const f=fields(sheet),rows:{retainedStatement:string;recordStatement:string;matches:boolean}[]=[];
  for(const item of life.mind.instance.context.items)for(const clause of item.meaning?.clauses??[]){
    const text=clause.gist,facet=clause.facet;
    if(facet.startsWith('gap_initial_')){
      for(const initial of initialAnswers)if(text===c.initial['note_'+initial as keyof typeof c.initial])
        rows.push({retainedStatement:text,recordStatement:fill(c.returned.rows.initial,f),matches:initial===sheet.initial});
    }else if(facet==='gap_actual'){
      const plan=(/^我实际采用了 ([AB])。/.exec(text)?.[1]) as Plan|undefined;
      if(plan)rows.push({retainedStatement:text,recordStatement:fill(c.returned.rows.actual,f),matches:plan===f.plan});
    }else if(facet.startsWith('gap_after_')){
      for(const answer of ['A','B','unknown','no_reason','unanswered'] as const)if(text===c.reassessment_notes[answer])
        rows.push({retainedStatement:text,recordStatement:fill(c.returned.rows.after,f),matches:answer===sheet.after});
    }
  }
  return rows;
}
