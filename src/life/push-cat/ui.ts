import {retainedPhoto} from './photo';
import {getLocale,setLocale,syncLocaleDocument,localeControl} from '../../i18n';
import {loadPercent} from '../../cognition/engine';
import {hasCatPhoto,pushBlock} from '../scheduler/integration';
import type {Life} from '../types';
import {demo as d} from './copy.json';
import {name,phrase,list} from './content';
import {sprite} from './pixels';
import {Play,adjacent,canLand,jump,push,move,sleep,ending,inventory,type Toy} from './rules';
import './style.css';

const {actions:a,board:labels,photo}=d;
type Line={zh:string;en:string};
type Caption=(en:boolean)=>string;
const say=(line:Line,toy?:Toy):Caption=>en=>phrase(line,en,{toy:toy?name(toy,en):''});
const button=(id:string,label:string,style='')=>`<button class="${style}" data-pc="${id}">${label}</button>`;
export function openBookcase(target:HTMLElement,life:Life,storage:Parameters<typeof setLocale>[1],keep:(proof:string)=>void,refresh:()=>void){
  const viewing=target.dataset.pushCat==='photo';
  const still=viewing?retainedPhoto(life)?.board:undefined;
  if((viewing?!still:pushBlock(life))||document.querySelector('dialog[open]'))return;
  const dialog=document.createElement('dialog'),position=target.dataset.pushCat;
  const origin=target.getBoundingClientRect().top,locale=getLocale(),original=window.render_game_to_text;
  dialog.className=still?'pc pc-photo':'pc';dialog.setAttribute('aria-labelledby','pc-title');
  document.body.append(dialog);
  let play=new Play(),selected=-1,moving=false,saved=false,keptHere=false;
  let caption=say(d.start);
  const used=hasCatPhoto(life),full=loadPercent(life.mind)>=100;
  const held=()=>play.board.cells[selected]?.at(-1);
  function release(next:Caption){
    caption=next;selected=-1;moving=false;
  }
  function square(i:number){
    const b=play.board,stack=b.cells[i],toy=held(),bottom=stack.at(-1);
    if(moving&&toy){
      if(!adjacent(selected,i)){caption=say(a.notAdjacent);return}
      if(i===b.cat){caption=say(a.onCat);return}
      if(stack.length>=2){caption=say(a.two);return}
      play.act(move(selected,i));
      release(bottom?en=>phrase(a.stacked,en,{top:name(toy,en),bottom:name(bottom,en)}):say(a.moved,toy));
    }else if(adjacent(b.cat,i)){
      selected=i;caption=say(bottom?d.toys[bottom].touch:labels.space);
    }else caption=say(b.cat<0?a.ledgeOnly:a.noReach);
  }
  function action(id:string){
    const b=play.board,toy=held();
    if(id==='exit'||id==='skip'){dialog.close();return}
    if(id==='again'){
      play=new Play();keptHere=false;release(say(d.reset));return;
    }
    if(b.asleep){
      if(id==='keep'&&!used&&!full&&!saved){
        try{keep(play.proof);saved=keptHere=true}
        catch{caption=say(photo.invalid)}
      }
      return;
    }
    if(id.startsWith('cell'))square(Number(id.slice(4)));
    if(id==='back')release(say(a.retracted));
    if(id==='cancel'){moving=false;caption=say(labels.selectedToy,toy)}
    if(id==='jump'){play.act(jump(selected));release(say(a.land))}
    if(id==='move'&&toy){
      moving=b.cells.some((_,i)=>canLand(b,selected,i));
      caption=say(moving?a.pick:a.noTarget,toy);
    }
    if(id==='push'&&toy){
      play.act(push(selected));
      const underneath=held(),empty=!inventory(b).top.length;
      release(en=>[phrase(d.toys[toy].drop,en),underneath?say(a.exposed,underneath)(en):empty?phrase(a.clearWait,en):''].join(en?' ':''));
    }
    if(id==='sleep'||id==='pillow'){
      play.act(sleep(id==='pillow'?selected:-1));
      if(!b.pillow)selected=-1;
      caption=say(d.ending[ending(b)],b.pillow);
    }
  }
  function draw(focus?:string){
    const scroll=dialog.scrollTop,b=still??play.board,en=getLocale()==='en',toy=held(),{top,floor}=inventory(b);
    const text=(pair:Line)=>phrase(pair,en),label=(pair:Line)=>say(pair,toy)(en);
    const cat=b.pillow==='seal'?text(photo.sealSleep):b.pillow?say(labels.sleeping,b.pillow)(en):text(b.asleep?labels.asleep:labels.cat);
    const aim=b.pillow?b.cells.findIndex(c=>c.at(-1)===b.pillow):selected;
    const facing=aim<0?0:aim-b.cat;
    const figure='<span class="pc-cat '+(facing>0?'right ':'')+(b.pillow?'cuddle':'')+'">'+
      sprite(b.asleep?'asleep':'cat')+(b.pillow?sprite(b.pillow):'')+'</span>';
    const cells=b.cells.map((stack,i)=>{
      const chosen=!b.asleep&&i===selected,here=b.cat===i;
      const lit=!b.asleep&&(moving?canLand(b,selected,i):adjacent(b.cat,i));
      const layers=[...stack].reverse(),names=layers.map(t=>name(t,en));
      const pillow=b.pillow&&layers[0]===b.pillow;
      const content=here?cat:names.length===2?phrase(pillow?photo.pillowStack:labels.stack,en,{top:names[0],bottom:names[1]}):
        pillow?phrase(photo.pillowCell,en,{toy:names[0]}):names[0]||text(labels.none);
      const title=phrase(labels.cell,en,{row:1+Math.floor(i/3),col:i%3+1,content});
      const status=chosen?phrase(labels.selected,en,{content}):lit?text(moving?labels.target:labels.reachable):'';
      const art=layers.map(t=>text(d.toys[t].art)).join(' · ');
      // Draw a pillow only once, tucked under the cat. Keep its original layer labelled.
      const pieces=layers.map((t,j)=>`<span>${t===b.pillow?'<small>'+text(photo.pillowMark)+'</small>':sprite(t)}${names[j]}</span>`).join('');
      const tag=b.asleep?'div':'button';
      return `<${tag} ${b.asleep?'role="img"':'data-pc="cell'+i+'"'} aria-label="${[title,status,art].filter(Boolean).join(' · ')}" title="${art||title}"
        class="pc-cell ${lit?'lit':''} ${chosen?'picked':''} ${names.length===2?'double':''}" >
        ${here?'<span>'+figure+text(labels.cat)+'</span>':pieces||'<span>·</span>'}
        ${chosen&&toy?'<i>'+sprite('paw')+'</i>':''}</${tag}>`;
    }).join('');
    let controls='',tip='';
    if(still){
      tip=text(photo.description);
    }else if(b.asleep){
      tip=text(keptHere?photo.saved:saved||used?photo.used:full?photo.full:photo.offer);
      if(!full&&!saved&&!used)controls=button('keep',text(photo.keep),'accent')+button('skip',text(photo.skip));
      else controls=button('exit',text(labels.return));
    }else if(moving)controls=button('cancel',text(a.cancelMove));
    else{
      if(selected>=0){
        controls=button('back',text(toy?a.back:a.unselect));
        if(toy)controls+=button('move',label(a.move))+button('push',label(a.push));
        else controls+=button('jump',text(a.jump),'accent');
      }
      if(b.cat>=0){
        if(toy)controls+=button('pillow',label(a.pillow),'accent');
        controls+=button('sleep',text(a.sleep));
      }
      tip=selected===-1?text(d.help):toy?text(labels.switch):'';
    }
    const title=b.asleep?text(d.clear)+'  //  '+text(photo.title):moving?text(labels.target):toy?label(labels.held):text(labels.top);
    dialog.innerHTML=`<header><div><b>PUSH<span>//</span>CAT</b><h2 id="pc-title">${text(still?photo.dialog:d.title)}</h2></div>${localeControl()}${button('exit',text(still?photo.close:d.exit))}</header>
      <div class="pc-desk"><div class="pc-shelf">
        <div class="pc-ledge" aria-label="${text(labels.ledge)}">${b.cat<0?figure:''}</div>
        <div class="pc-grid">${cells}</div></div>
        <div class="pc-floor">${text(labels.floor)}${floor.map(t=>'<span title="'+name(t,en)+'">'+sprite(t)+'</span>').join('')||' ·'}</div></div>
      <section tabindex="-1" aria-live="polite"><strong>${still?cat:title}</strong>${still?'':'<p>'+caption(en)+'</p>'}
      ${b.asleep?'<div class="pc-lists">'+phrase(labels.listTop,en,{list:list(top,en)})+'<br>'+phrase(labels.listFloor,en,{list:list(floor,en)})+'</div>':''}</section>
      ${still?'<small>'+tip+'</small>':`<div class="pc-controls">${controls}</div><small>${tip}</small>
      <footer>${button('again','↻ '+text(d.again))}<small>${text(d.local)}</small></footer>`}`;
    const next=focus==='lang'?dialog.querySelector('[data-locale]'):dialog.querySelector('[data-pc="'+focus+'"]:enabled');
    const fallback=dialog.querySelector('.lit');
    if(focus){
      const anchor=b.asleep&&focus!=='lang'?dialog.querySelector<HTMLElement>('section'):null;
      (anchor??(next??fallback) as HTMLElement|null)?.focus({preventScroll:true});
    }
    dialog.scrollTop=scroll;
  }
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.addEventListener('click',e=>{
    const btn=(e.target as Element).closest('button');
    if(!btn||btn.disabled)return;
    const {pc,locale}=btn.dataset;
    if(locale==='en'||locale==='zh-CN'){setLocale(locale,storage);syncLocaleDocument();draw('lang')}
    else if(pc&&(!still||pc==='exit')){action(pc);if(dialog.open)draw(pc)}
  });
  dialog.addEventListener('close',()=>{
    window.render_game_to_text=original;dialog.remove();
    if(saved||locale!==getLocale())refresh();
    const back=document.querySelector<HTMLElement>('[data-push-cat="'+position+'"]');
    if(back){back.focus({preventScroll:true});window.scrollBy({top:back.getBoundingClientRect().top-origin,behavior:'instant'})}
  });
  draw();dialog.showModal();
  dialog.querySelector<HTMLElement>('.lit')?.focus({preventScroll:true});
  window.render_game_to_text=()=>JSON.stringify({mode:'PUSH//CAT',coordinates:'0–5 row-major from upper left, -1 ledge, stacks bottom first',
    ...(still??play.board),selected:play.board.asleep?-1:selected,moving,visible:dialog.innerText});
}
