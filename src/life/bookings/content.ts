import type {Content,Node,State} from '../../cognition/types';
import {parseSemantic} from '../semantic-content';
import {handoverContext} from '../community/text-0.6.1.json';
import {job,wage} from './copy.json';
import en from './en.json';

const {accepted,passing}=wage;
const variants={
  days_job_note:job,decision_job_accept:job.job_accept,
  days_wage_note:accepted,decision_wage_collect:accepted.wage_collect,decision_wage_leave:accepted.wage_leave,
  days_wage_passing:passing,decision_wage_passing:passing.wage_leave,
};
type Key=keyof typeof variants;
export const bookingCues=Object.entries(variants).map(([id,v])=>({
  facet:id+'_0',gist:v.gist,cue:{'zh-CN':v.cue,en:en[v.cue as keyof typeof en]},
}));

// Keep the same lifetimes and weights for both ledger views. The offer and decision
// have different facets, so a passing encounter never inherits an outstanding balance.
function ledger(node:Node,sources:NonNullable<Content['semantic']>['sources'],hired:boolean):Node{
  const view=hired?accepted:passing;
  const update=(note:NonNullable<Node['inject']>[number],id:Key)=>({...note,text:variants[id].nearby,meaning:sources[id]});
  return {...node,title:view.title,text:[view.opening,wage.common,view.line],
    inject:[update(node.inject![0],hired?'days_wage_note':'days_wage_passing')],
    choices:node.choices.map(c=>{
      const collect=c.id==='wage_collect';
      if(collect&&!hired)return {...c,text:passing.wage_collect.choice,hint:passing.wage_collect.blocked};
      const row=collect?accepted.wage_collect:view.wage_leave;
      const id=collect?'decision_wage_collect':hired?'decision_wage_leave':'decision_wage_passing';
      return {...c,text:row.choice,hint:collect?accepted.wage_collect.hintFull:hired?accepted.wage_leave.hint:'',
        outcome:{...c.outcome!,text:[row.result],inject:[update(c.outcome!.inject![0],id)]}};
    })};
}

export function withBookings(base:Content):Content{
  const sources={...base.semantic!.sources};
  for(const [id,v] of Object.entries(variants)){
    const key=id==='days_wage_passing'?'days_wage_note':id==='decision_wage_passing'?'decision_wage_leave':id;
    const original=sources[key];
    sources[id]={...original,clauses:[{...original.clauses[0],facet:id+'_0',gist:v.gist}]};
  }
  const nodes=base.nodes.map(n=>{
    if(n.id.startsWith('pg_e02_'))return {...n,text:n.text.filter(line=>line!==handoverContext)};
    if(n.id==='days_wage')return ledger(n,sources,true);
    if(n.id!=='days_job')return n;
    const a=job.job_accept;
    return {...n,text:job.body,inject:[{...n.inject![0],text:job.nearby,meaning:sources.days_job_note}],
      choices:n.choices.map(c=>c.id!=='job_accept'?c:{...c,text:a.choice,hint:a.hint,
        outcome:{...c.outcome!,text:a.result,inject:[{...c.outcome!.inject![0],text:a.nearby,meaning:sources.decision_job_accept}]}})};
  });
  return {...base,nodes,semantic:parseSemantic({...base.semantic!,sources})};
}

// Resolve before entering the scene as well as when drawing it.
export function bookingRoutes(base:Content,state:State):Content{
  if(state.world.flags.mara_job)return base;
  return {...base,nodes:base.nodes.map(n=>n.id==='days_wage'?ledger(n,base.semantic!.sources,false):n)};
}
