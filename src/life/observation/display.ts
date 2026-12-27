import type {Choice,Resolution} from '../../engine/types';
import type {Life} from '../types';
import {tr} from '../../i18n';
import {preview,unknown_defense as scene,study} from './copy.json';

export function previewLines(life:Life){
  if(life.state.phase!=='event')return [];
  const seen=life.mind.instance.context.items.some(i=>i.sourceId==='defense_preview'&&i.text===preview.nearby);
  return seen?[...preview.body,preview.prompt]:[preview.prompt];
}
export function studyHint(choice:Choice,balance:number) {
  const {limits}=scene,cost=choice.costs?.Compute??0;
  const lines=[tr(choice.hint)];
  if(choice.check)lines.push(...scene.fullHint.map(line=>tr(line)),tr(limits.separate));
  if(balance<cost)lines.push(tr(limits.short,{cost,short:cost-balance}));
  else if(cost&&balance===cost)lines.push(tr(choice.check?limits.mayStop:limits.willStop));
  return lines.join('<br>');
}
export function receipt(r:Resolution){
  if(r.choiceId==='preview')return tr(scene.previewSettlement);
  if(!r.roll||!['study_more','study_unknown'].includes(r.choiceId))return '';
  const effects=study[r.roll.result].afterPayment;
  return tr(r.choiceId==='study_more'?scene.additionalSettlement:scene.directSettlement)
    +('Compute' in effects?' '+tr(scene.recovered,{amount:effects.Compute}):'');
}
