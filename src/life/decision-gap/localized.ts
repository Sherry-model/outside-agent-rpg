import c from './copy.json';
import groups from './english.json';
import {quote} from './transaction';
const dict:Record<string,string>=Object.assign({},...Object.values(groups));
const generated:Record<string,string>={};
function register(template:string,values:Record<string,string|number>){
  const render=(s:string,en:boolean)=>s.replace(/\{(\w+)\}/g,(_,key)=>String(en?dict[values[key]]??values[key]:values[key]));
  generated[render(template,false)]=render(dict[template],true);
}
for(const plan of ['A','B'] as const)for(let before=plan==='A'?2:4;before<=100;before++)register(c.transaction.note,quote(plan,before));
const v=c.ui.answer_values;
for(const initialAnswer of [v.initialA,v.initialB,v.initialUnknown])for(const plan of ['A','B']){
  for(const afterAnswer of [initialAnswer===v.initialA?v.afterAStill:v.afterANow,v.afterB,v.afterUnknown,v.afterNoReason,v.afterUnanswered]){
    const values={initialAnswer,plan,afterAnswer};
    register(c.returned.note,values);
    register(c.reassessment.three_stage_receipt,values);
    for(const row of Object.values(c.returned.rows))register(row,values);
  }
}
export const gapEnglish={...generated,...dict};
