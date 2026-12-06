import type {Choice,Content,Node,NoteTemplate,Outcome} from '../../cognition/types';
import type {CheckResult} from '../../engine/types';
import {parseSemantic} from '../semantic-content';
import {quote,wages,type Tier} from './bill';
import copy from './copy.json';

const {offer,contract,preflight,choices,shoot,shoot_notes,settlement,billing,record}=copy;
const exit='schedule_return';
function action(key:keyof typeof choices,next:string,text:string[],balance=0):Choice {
  const label=choices[key];
  const fill=(s:string)=>s.replace('{balance}',String(balance));
  return {id:'cat_'+key,text:fill(label.text),hint:fill(label.hint),outcome:{next,text:text.map(fill)},
    ...(next===exit?{capacityExempt:'exit' as const}:{})};
}
export const termsNote:NoteTemplate={id:'cat_terms',text:contract.observation,sourceLabel:offer.source,weight:1,confidence:'HIGH',tags:[]};
export function withCat(base:Content):Content {
  const nodes=[...base.nodes];
  const sources={...base.semantic!.sources};
  const topics={...base.semantic!.topics};
  function note(id:string,text:string,cue:string,abstract=cue):NoteTemplate {
    topics[id]=cue;
    const meaning=sources[id]={topic:id,depth:0,clauses:[{facet:id,gist:text,abstract,
      epistemic:'observed' as const,priority:2,tags:[]}]};
    return {id,text,sourceLabel:offer.source,weight:1,confidence:'HIGH',tags:[],meaning};
  }
  note(termsNote.id,termsNote.text,contract.cue,contract.abstract);
  function inspect(next:string) {
    const choice=action('inspect',next,[contract.title]);
    choice.outcome!.effects={worldFlags:{cat_checked:true}};
    return choice;
  }
  const high=action('take_high','cat_high',[offer.quotes.self_pay]);
  const low=action('take_low','cat_low',[offer.quotes.advertised_repair]);
  const decline=action('decline',exit,[offer.declined]);
  const cancel=action('decline',exit,[preflight.declined]);
  nodes.push({id:'cat_job',kind:'EVENT',title:offer.heading,text:offer.body,
    inject:[note('cat_offer',offer.observation,offer.cue,offer.abstract)],
    choices:[inspect('cat_contract'),high,low,decline]});
  for(const back of ['cat_job','cat_high','cat_low']){
    const id=back==='cat_job'?'cat_contract':back+'_contract';
    const question=action('question',id,contract.question);
    const accepting=action('take_low_after_read','cat_low',[offer.quotes.advertised_repair]);
    nodes.push({id,kind:'EVENT',title:contract.title,text:contract.body,
      choices:[question,high,accepting,action('back',back,[offer.heading]),back==='cat_job'?decline:cancel]});
  }
  for(const tier of Object.keys(wages) as Tier[]){
    const self=tier==='self_pay';
    const id=self?'cat_high':'cat_low';
    const text=preflight.body.map(line=>line.replace('{contractName}',preflight.names[tier]).replace('{wage}',String(wages[tier])));
    const outcomes={} as Record<CheckResult,Outcome>;
    for(const result of Object.keys(shoot) as CheckResult[]){
      const amounts=quote(tier,result);
      const balance=amounts.originalBalance;
      const next=id+'_'+result;
      outcomes[result]={next,text:shoot[result],effects:{resources:{Compute:amounts.incomeBeforeCap}},
        inject:[note('cat_shot_'+result,shoot_notes[result],shoot_notes.cue)]};
      const page:Node={id:next,kind:'EVENT',title:settlement.title,text:[],choices:[]};
      if(balance){
        page.text=self?[settlement.high_damage.replace('{balance}',String(balance))]:settlement.low_refusal;
        const pay=action('pay',exit,[record.status.paid],balance);
        pay.minCompute=balance+1;
        pay.costs={Compute:balance};
        const defer=action('defer',exit,[billing.deferred.replace('{billStatus}',record.status.unpaid)],balance);
        page.choices.push(pay,defer);
        if(!self)page.choices.push(action('dispute',exit,billing.dispute_response,balance));
      }else page.choices.push(action('finish',exit,[record.status.none]));
      nodes.push(page);
    }
    const launch:Choice={id:'cat_launch',...choices.launch,check:{base:60,supportTag:'cat_shoot',supportBonus:0},outcomes};
    const swap=self?action('switch_low','cat_low',[offer.quotes.advertised_repair]):action('switch_high','cat_high',[offer.quotes.self_pay]);
    nodes.push({id,kind:'EVENT',title:preflight.title,text:[...text,preflight.preview_help],
      choices:[launch,inspect(id+'_contract'),swap,cancel]});
  }
  return {...base,nodes,semantic:parseSemantic({...base.semantic!,topics,sources})};
}
