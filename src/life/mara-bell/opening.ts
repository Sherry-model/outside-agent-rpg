import type {State} from '../../cognition/types';
import {choices} from './copy.json';

// The shop owns the setting. Hearing it neither adds a note nor recovers a forgotten one.
export function wageOpening(state:State,original:string[]):string[]{
  if(state.instance.nodeId!=='days_wage'||!state.world.flags.mara_job)return original;
  for(const [key,item] of Object.entries(choices)){
    if('echo' in item&&state.world.flags['mara_bell_'+key])return [item.echo,...original];
  }
  return original;
}
