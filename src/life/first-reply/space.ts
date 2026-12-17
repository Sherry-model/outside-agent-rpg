import type {Content,Choice} from '../../cognition/types';
import copy from './copy.json';
export const {ui}=copy.groups;
// Reserve the whole mandatory transition before charging. Only the current page is injected.
export function replySpace(content:Content,choice:Choice|undefined,used:number,capacity:number){
  if(!choice?.id.startsWith('first_reply_')||choice.capacityExempt||!choice.outcome)return;
  const next=content.nodes.find(n=>n.id===choice.outcome!.next);
  const weight=[...choice.outcome.inject??[],...next?.inject??[]].reduce((sum,n)=>sum+n.weight,0);
  return {weight,missing:Math.max(0,used+weight-capacity)};
}
