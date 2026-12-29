import {tr} from '../../i18n';

// Two 32 × 26 signature slots. Coordinates describe pixels, not screen space.
const fur='#e9a457',cream='#fff0c3',shade='#aa6037',ink='#37263a',mint='#8ad9bd';
const rect=(x:number,y:number,w:number,h:number,color:string)=>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`;
const path=(d:string,color:string)=>`<path d="${d}" fill="${color}"/>`;
const feet=(x:number)=>[x,x+5].map((a,i)=>rect(a,17,3,5,i?fur:shade)+rect(a-1,21,4,2,cream)).join('');
const ticks=(x:number,y:number)=>rect(x,y,3,1,cream)+rect(x+1,y-1,1,3,cream);
export type Ears='flop'|'prick'|'mixed';
function head(ears:Ears,calling:boolean){
  const low=ears==='flop';
  const ear=(x:number,up:boolean)=>up?
    path(`M${x} 11v-7h2v2h2v2h1v3z`,shade)+rect(x+1,6,1,3,'#f89a83'):
    path(`M${x} 10h3v2h1v9h-1v2h-3v-1h-1v-10h1z`,shade)+rect(x,13,1,7,'#c77d44');
  const face=path('M10 9h2v-1h9v1h2v2h1v6h-2v2H11v-1H9v-7h1z',fur)+
    rect(14,8,3,7,cream)+rect(12,14,9,4,cream)+rect(12,11,2,2,ink)+rect(19,11,2,2,ink)+
    rect(low?15:16,14,3,2,ink)+rect(low?16:17,16,1,1,ink)+
    (calling?rect(15,17,4,2,ink)+rect(16,18,2,2,'#ef8574'):rect(low?15:16,17,3,1,ink))+
    rect(10,14,2,1,'#f38370')+rect(21,14,2,1,'#f38370');
  const marks=calling?path('M4 9h3v2H4zM6 6h2v2H6zM5 14h3v1H5z',cream):'';
  return rect(18,12,14,7,fur)+rect(20,17,12,2,cream)+feet(20)+rect(22,11,2,8,mint)+rect(23,18,2,2,'#ffe782')+
    (low?'<g transform="translate(-2 4)">'+face+'</g>'+ear(6,false)+ear(20,false):
      '<g transform="translate(30 0) scale(-1 1)">'+ear(8,true)+'</g>'+face+ear(8,ears==='prick'))+marks;
}
function back(moving:boolean,tucked:boolean){
  const tail=tucked?rect(47,20,10,2,fur)+rect(44,20,4,2,cream):moving?
    path('M48 14h4v-3h2V8h2V5h3v5h-2v3h-2v2h-4v2h-3z',fur)+rect(56,3,3,4,cream)+
    path('M51 4h1v4h-1zM60 10h2v2h-2zM58 13h2v1h-2z',mint):
    path('M48 13h4v-2h2V7h-6v2h-3V6h2V4h8v2h2v6h-2v2h-2v2h-5z',fur)+rect(45,6,3,4,cream);
  return tail+rect(32,12,18,7,fur)+rect(49,13,3,5,fur)+rect(32,17,15,2,cream)+
    rect(40,12,5,2,shade)+rect(41,14,3,1,shade)+feet(42);
}
const water=path('M9 10h12v3h2v-2h4v2h-2v2h-2v5H8v-7H6v-3h2v4h1z',mint)+rect(11,8,9,2,cream)+rect(14,6,3,2,fur)+
  rect(40,11,13,9,cream)+rect(53,12,5,6,cream)+rect(53,14,3,2,ink)+rect(39,20,16,1,fur)+
  path('M43 9V6h2V3h1v4h-2v2zM49 8V5h1v3zM25 9V6h2v3z',mint);
const door=rect(39,4,17,19,shade)+rect(40,5,15,18,ink)+rect(42,6,13,17,fur)+rect(44,9,9,9,cream)+rect(45,11,6,5,shade);
type Pose='half'|'door'|'still'|'bark'|'wag'|'together'|'early'|'sleep'|'long'|'apart'|'window'|'triangle'|'swap'|'answer'|'mixed';
export function board(alt:string,pose:Pose,ear:Ears='flop'){
  const empty=['half','door','window','triangle'].includes(pose),reverse=['swap','answer','mixed'].includes(pose);
  const tail=back(['wag','early','together','swap'].includes(pose),pose==='sleep');
  const face=head(pose==='mixed'?'mixed':pose==='swap'||pose==='answer'?'prick':ear,['bark','together','answer'].includes(pose));
  let art=pose==='apart'?water:pose==='door'?door:empty?tail:face+tail;
  if(pose==='long')art='<g transform="translate(0 8) scale(.62)">'+face+'</g>'+
    rect(19,15,26,5,fur)+rect(19,19,26,1,cream)+'<g transform="translate(24 8) scale(.62)">'+tail+'</g>';
  if(pose==='window')art+=rect(54,16,8,7,shade)+rect(55,17,2,3,'#ffdc78')+rect(59,17,2,3,ink);
  if(pose==='triangle')art+=path('M34 19h1v-3h1v-3h1v-3h2v4h1v3h1v2H40v-1H39v-3H37v3H36v2h4v1H34z',mint);
  if(reverse)art='<g transform="translate(64 0) scale(-1 1)">'+art+'</g>';
  if(pose==='early')art+=ticks(48,6);
  return `<svg class="dog-board" role="img" aria-label="${tr(alt)}" viewBox="0 0 64 26" shape-rendering="crispEdges">
    ${rect(0,0,32,26,empty?'#101515':'#203335')+rect(32,0,32,26,'#29293a')}
    ${rect(2,24,28,1,'#38534b')+rect(34,24,28,1,'#4b4659')+art}
    ${rect(31.8,0,.4,26,pose==='apart'?cream:'#73796a')}</svg>`;
}
