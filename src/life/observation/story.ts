import type {CheckResult,StoryEvent,Resolution} from '../../engine/types';
import type {NoteTemplate} from '../../cognition/types';
import {preview,study,unknown_defense as scene} from './copy.json';

export function reviseObservation(events: Record<string,StoryEvent>) {
  const event=events.unknown_defense;
  const direct=event.choices[0];
  if(direct.id!=='study_unknown'||!direct.check)throw Error('缺少研究检定');
  event.text=scene.body;
  direct.hint=scene.choices[0].hint;
  const extra=structuredClone(direct);
  extra.id='study_more';
  extra.text=preview.continue.choice;
  extra.hint=preview.continue.hint;
  extra.costs={Compute:10};
  for(const result of Object.keys(study) as CheckResult[]){
    for(const choice of [direct,extra]){
      const outcome=choice.outcomes[result];
      outcome.text=choice===direct?study[result].direct:study[result].additional;
      // Preserve all original flags, checks and personality changes.
      outcome.effects={...outcome.effects,resources:study[result].afterPayment};
    }
  }
  const first=scene.choices[3];
  event.choices.push({id:'preview',text:first.choice,hint:first.hint,costs:{Compute:2},
    outcome:{text:preview.body,next:'defense_preview'}});
  events.defense_preview={...event,id:'defense_preview',text:[preview.prompt],choices:[
    {id:'stop_preview',text:preview.stop.choice,hint:preview.stop.hint,
      outcome:{text:preview.stop.result,next:'old_memory'}},extra
  ]};
}

export const previewNote:NoteTemplate={id:'observation_preview',text:preview.nearby,weight:3,
  tags:['film_jump'],confidence:'HIGH',sourceLabel:scene.title};

export function researchNote(r:Resolution):NoteTemplate|undefined {
  if(r.choiceId==='preview')return previewNote;
  if(r.choiceId==='stop_preview')return {id:'observation_stop',text:preview.stop.nearby,weight:1,
    tags:[],confidence:'HIGH',sourceLabel:scene.title};
  if((r.choiceId==='study_unknown'||r.choiceId==='study_more')&&r.roll)
    return {...previewNote,id:'observation_study',text:study[r.roll.result].nearby};
}
