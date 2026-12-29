import type {Choice,State} from '../../cognition/types';
import {t,tr} from '../../i18n';
import {weight} from '../../cognition/engine';
import {connect,entry,positions,returns,sample,title,view} from './copy.json';
import {exposures,returnId,sampleShort,stops,type View} from './rules';
import {rainArt} from './art';

export function rentHint(s:State){
  const used=weight(s),cap=s.instance.context.capacity,missing=3-s.instance.resources.Compute;
  const space=used+1-cap,extra=sampleShort(used,cap);
  const lines=[tr(entry.hint),tr(entry.terms)];
  if(missing>0)lines.push(tr(entry.short,{missing}));
  if(space>0)lines.push(tr(space===1?entry.full:entry.fullMore,{missing:space}));
  else if(extra&&missing<=0)lines.push(tr(extra===1?entry.tightOne:entry.tight,{missing:extra}));
  return lines.map(l=>'<small>'+l+'</small>').join('');
}
function traces({stop,weather}:View){
  const p=positions[stop];
  const row=(key:'front'|'rear')=>{
    const data=p[key],spoken=[...data].map(d=>tr(sample.spoken[d as keyof typeof sample.spoken])).join(' · ');
    return `<div class="rain-row ${key}" role="img" aria-label="${tr(p[key==='front'?'frontRead':'rearRead'])} ${spoken}">
      ${weather?'<b>'+tr(view[key])+'</b>':''}
      <span aria-hidden="true">${[...data].map(n=>'<i data-tap="'+n+'"></i>').join('')}</span></div>`;
  };
  return '<div class="rain-traces">'+row('front')+row('rear')+'</div>';
}
function controls(s:State,v:View){
  const used=weight(s),capacity=s.instance.context.capacity,missing=sampleShort(used,capacity);
  return '<div class="choices">'+[false,true].map((save,i)=>{
    const total=used+(save?12:1);
    const warning=save&&missing?tr(missing===1?returns.shortOne:returns.short,{missing}):
      total===capacity?tr(returns.fullAfter):used>=capacity?tr(returns.fullNow):'';
    return `<button class="choice" data-pilot-choice="${returnId(v,save)}" ${save&&missing?'disabled':''}>
      <kbd>${i+1}</kbd><span class="choice-copy"><strong>${tr(save?returns.sample:returns.only)}</strong>
      <small>${tr(save?returns.twelve:returns.one,{total,capacity})}</small>
      ${warning?'<small class="rain-limit">'+warning+'</small>':''}</span></button>`;
  }).join('')+'</div>';
}

export class RainView {
  stop:View['stop']='edge';
  weather=true;
  feedback='';
  moved=false;
  move(action:string){
    if(action==='weather'){this.weather=!this.weather;this.feedback='';return;}
    const next=stops.indexOf(this.stop)+(action==='back'?-1:1);
    if(!stops[next]){this.feedback=next<0?view.innerLimit:view.outerLimit;return}
    this.stop=stops[next];this.moved=true;
    this.feedback=action==='back'?view.stepIn:view.stepOut;
  }
  choices(choices:Choice[]){
    return choices.filter(c=>c.id===returnId(this,true)||c.id===returnId(this,false));
  }
  snapshot(s:State){
    const frozen=exposure(s),v=frozen||this,p=positions[v.stop];
    return {weather:v.weather?t(view.weather):null,front:p.front,rear:p.rear,
      ...(frozen?{}:{scene:t(p.scene),feedback:t(this.feedback)})};
  }
  render(s:State){
    const p=positions[this.stop];
    const intro=this.weather&&!this.moved?'<div class="rain-intro">'+connect.body.map(line=>
      line===connect.sticker?'<strong>'+tr(line)+'</strong>':'<p>'+tr(line)+'</p>').join('')+'</div>':'';
    return `<section class="rain-console">
      <header><h1 id="event-title" tabindex="-1">${tr(title)}</h1><span>${tr(connect.paid)}</span></header>
      <div class="rain-place">${this.weather?'<span>'+tr(view.weather)+'</span><b>'+tr(p.label)+'</b>':''}</div>
      ${rainArt(this.stop)}${traces(this)}
      <div class="rain-drive">
        <button data-rain="back">← ${tr(view.back)}</button><button data-rain="forward">${tr(view.forward)} →</button>
        <button data-rain="weather" aria-pressed="${this.weather}">${tr(this.weather?view.off:view.on)}</button>
      </div>
      <div aria-live="polite"><p class="rain-feedback">${tr(this.feedback)}</p>
      <p class="rain-scene">${tr(p.scene)}</p></div>
      ${this.weather?'<p class="rain-legend">'+tr(sample.legend)+'<br>'+tr(view.order)+'</p>'+intro+'<p class="rain-legend">'+tr(connect.restart)+'</p>':''}
      ${controls(s,this)}
    </section>`;
  }
}
function exposure(s:State){
  const cmd=s.history.find(h=>h.id===s.instance.pendingId)?.command;
  return cmd?.type==='choose'&&exposures.find(x=>x.id===cmd.choiceId);
}
export function frozenRain(s:State){
  const v=exposure(s);
  return v?`<section class="rain-console"><h1 id="event-title" tabindex="-1">${tr(title)}</h1>
    ${v.weather?'<div class="rain-place"><span>'+tr(view.weather)+'</span><b>'+tr(positions[v.stop].label)+'</b></div>':''}
    ${rainArt(v.stop)}${traces(v)}</section>`:'';
}
