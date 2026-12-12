import type {State} from '../../cognition/types';
import {gapSummary} from './posts';
export function materialWeight(state:State,id:string){
  const source=id==='gap_private'?'gap_returned':gapSummary.id;
  return state.instance.context.items.some(item=>item.sourceId===source)?0:id==='gap_private'?2:gapSummary.weight;
}
