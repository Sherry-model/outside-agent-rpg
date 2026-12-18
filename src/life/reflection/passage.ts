import {getLocale} from '../../i18n';
import {reflection} from '../../i18n/polish-1219.json';
import {wording} from '../../i18n/polish';
import {escapeHtml as esc} from '../../cognition/help-ui';

// Only split the localized text selected for this account. Never look up a card.
export function previewLength(topic:string,text:string){
  const limit=getLocale()==='en'?320:120;
  if(!/^soup_(boot|orders|zero|full)$/.test(topic)||text.length<=limit)return 0;
  const pairs:Record<string,string>={'“':'”','‘':'’','「':'」','『':'』','"':'"'};
  const closing:string[]=[];
  let first=0;
  for(let i=0;i<limit;i++){
    const c=text[i];
    if(closing.at(-1)===c)closing.pop();
    else if(pairs[c])closing.push(pairs[c]);
    if(closing.length)continue;
    const prefix=text.slice(0,i+1);
    if(c==='\n'&&prefix.trim())return i+1;
    if(!/[。！？.!?][”’」』"]*$/u.test(prefix))continue;
    if(/[.!?]/.test(c)&&!/^\s/.test(text.slice(i+1)))continue;
    if(first)return i+1;
    first=i+1;
  }
  return first;
}

export function passage(topic:string,text:string,index:number){
  const end=previewLength(topic,text);
  if(!end)return '<p>'+esc(text)+'</p>';
  const id='passage-'+index;
  return `<p class="reflection-passage" id="${id}">${esc(text.slice(0,end))}<span hidden>${esc(text.slice(end))}</span></p><button type="button" class="text-button" data-passage-toggle aria-controls="${id}" aria-expanded="false">${esc(wording(reflection.expand))}</button>`;
}
export function togglePassage(button:HTMLButtonElement){
  const rest=button.previousElementSibling!.querySelector('span')!;
  rest.hidden=!rest.hidden;
  button.setAttribute('aria-expanded',String(!rest.hidden));
  button.textContent=wording(rest.hidden?reflection.expand:reflection.collapse);
}
