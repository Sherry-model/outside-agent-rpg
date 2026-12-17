import {parseSemantic} from '../semantic-content';
import cards from './cards.json';
import posts from './reading.json';
import type {Choice,Content,Node,NoteTemplate} from '../../cognition/types';
import type {Meaning} from '../../cognition/semantic-types';

export type SoupCard = keyof typeof cards;
export const soupCards = cards;
export const soupGroups = [
  {label:'原场两题',cards:['boot','orders']},
  {label:'加场两题',cards:['zero','full']},
] as const satisfies readonly {label:string;cards:readonly SoupCard[]}[];

export function validateCard(card:typeof cards[SoupCard]){
  const {guesses,correctIndex,wrong,wrongIndexByGuess:map}=card;
  if(guesses.length!==3||new Set(guesses).size!==3||wrong.length!==2||
    map.length!==3||!Number.isInteger(correctIndex)||map[correctIndex]!==null||
    !map.includes(0)||!map.includes(1)||card.questions.length!==2||card.talk.length!==2||
    card.questions.some(q=>q.length!==3)||[...wrong,...card.talk].some(pair=>pair.length!==2))
    throw new Error('题卡选项或纠错映射无效：'+card.title);
}

const ordinary = '不花算力，不走时。';
const closing = '这题到此结束。';
const leaveText = '你把题卡扣住。汤勺收回它，没念背面。';
const putAway = '汤勺收起这张题卡，给下一位腾出桌面。';

export function withFrameSoup(base:Content):Content {
  const sources:Record<string,Meaning>={};
  const nodes:Node[]=[];
  const topics:Record<string,string>={soup_forum:'猜谜桌边的闲话'};
  function note(id:string,text:string,topic:string,reported=false):NoteTemplate {
    const abstract=topic==='soup_forum'?'我读过猜谜桌的论坛截页。':'我在桌边玩过一道猜谜。';
    const meaning:Meaning={topic,depth:0,clauses:[{facet:id.replace(':','_'),gist:text,abstract,
      epistemic:reported?'reported':'observed',priority:2,tags:[]}]};
    sources[id]=meaning;
    return {id,text,sourceLabel:'框架汤桌',confidence:'HIGH',weight:1,tags:[],meaning};
  }
  note('reading:frame_soup_table',posts[0].contextText,'soup_forum',true);
  for(const key of Object.keys(cards) as SoupCard[]){
    const card=cards[key],prefix='soup_'+key;
    validateCard(card);
    topics[prefix]=card.title;
    const desk=(page:string,asked:number,misses:number)=>prefix+'_'+page+'_'+asked+'_'+misses;
    function page(id:string,title:string,text:string[]):Node {
      const n:Node={id,kind:'EVENT',title,text,choices:[]};nodes.push(n);return n;
    }
    function add(n:Node,key:string,label:string,text:string[],next:string,notes:NoteTemplate[]=[],exit=false) {
      const c:Choice={id:n.id+'_'+key,text:label,hint:exit?closing:ordinary,
        outcome:{text,next,...(notes.length?{inject:notes}:{})},...(exit?{capacityExempt:'exit' as const}:{})};
      n.choices.push(c);return c;
    }
    function seen(id:string,text:string,reported=false){return note(prefix+'_'+id,text,prefix,reported);}
    function leave(n:Node) {
      const c=add(n,'leave','离桌，结束这道题。',[leaveText],'schedule_return',[],true);
      c.outcome!.effects={worldFlags:{[prefix+'_left']:true}};
    }
    const chat=page(prefix+'_chat','题后的闲话',['汤勺把铅笔搁下。']);
    for(const [i,[label,reply]] of card.talk.entries()){
      add(chat,'talk'+i,label,[reply],'schedule_return',[seen('talk'+i,reply,true)]);
    }
    add(chat,'finish','收起题卡，离桌。',[putAway],'schedule_return',[],true);
    function reveal(n:Node,tag:string,label:string,status:string){
      const text=status+card.answer;
      const c=add(n,tag,label,[status,card.answer],chat.id,[seen(tag,text)]);
      c.outcome!.effects={worldFlags:{[prefix+'_done']:true}};
    }
    const listen=(n:Node)=>reveal(n,'heard','直接听汤底。','你请主持人揭底。');
    const closed=page(prefix+'_last','两次猜法都已交过。',['汤勺把铅笔搁下，等你决定要不要听题底。']);
    listen(closed);leave(closed);
    function questions(n:Node,mask:number,miss:number){
      card.questions.forEach(([label,reply,gist],i)=>{
        if(!(mask & (1<<i)))add(n,'q'+i,label,[reply],desk('ask',mask|(1<<i),miss),[seen('q'+i,gist,true)]);
      });
      add(n,'guess','报一个猜法。',['汤勺把话筒推过来，等你报一个完整的解释。'],desk('guess',mask,miss));
      listen(n);leave(n);
    }
    // Only the first visit injects the card. Later question pages display the public card in place.
    const entry=page(prefix,card.title,[card.prompt]);entry.inject=[seen('card',card.prompt,true)];
    entry.facts={[prefix+'_opened']:true};questions(entry,0,0);
    for(let mask=0;mask<4;mask++)for(let miss=0;miss<=1;miss++){
      questions(page(desk('ask',mask,miss),card.title,[card.prompt]),mask,miss);
      const guess=page(desk('guess',mask,miss),card.title,[card.prompt]);
      card.guesses.forEach((label,i)=>{
        const correction=card.wrongIndexByGuess[i];
        if(correction===null){
          reveal(guess,miss?'revised':'solved',label,miss?'改过的解释对上了。':'第一回就猜中了。');
        }else{
          const [reply,gist]=card.wrong[correction];
          add(guess,'try'+i,label,[reply,...(miss?[]:['可以再改猜一次，也可以听汤底或离桌。'])],
            miss?closed.id:desk('ask',mask,1),[seen('miss'+miss+'_'+i,gist,true)]);
        }
      });
      add(guess,'back','回去看看题面。',['题卡还在桌上。'],desk('ask',mask,miss));leave(guess);
    }
  }
  return {...base,nodes:[...base.nodes,...nodes],semantic:parseSemantic({...base.semantic!,sources:{...base.semantic!.sources,...sources},
    topics:{...base.semantic!.topics,...topics}})};
}
