import {positions,view} from './copy.json';
import {tr} from '../../i18n';
import type {Stop} from './rules';

// Side elevation on a fixed pixel grid. The drip always falls at x=82.
const offset={inside:10,edge:50,outside:101};
const rect=(x:number,y:number,w:number,h:number,fill:string)=>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
const repeat=(n:number,fn:(i:number)=>string)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const wet='#9fe1e2',dark='#122125',steel='#445d61',gold='#f5cb78';
const skyline=repeat(9,i=>{
  const x=i*21,y=8+i*11%19;
  return rect(x,y,19,45,'#243d48')+rect(x+4,y-3,7,3,'#243d48')+
    repeat(12,j=>rect(x+2+j%3*5,y+3+Math.floor(j/3)*6,3,3,(i*5+j*7)%11<2?'#ae9766':'#304e57'));
});
const rain=repeat(57,i=>rect(85+i*41%82,i*17%47,1,2+i%4,i%4?'#638e97':'#a0c7c6'));
const shelter=rect(0,0,78,51,'#253233')+rect(0,10,76,2,dark)+
  repeat(6,i=>rect(i*13,15,11,32,'#334142')+rect(i*13,15,1,32,'#455253'))+
  rect(0,0,83,9,dark)+rect(0,1,83,5,'#4d6664')+rect(0,1,83,1,'#93a99a')+
  repeat(14,i=>rect(i*6,2,1,4,steel))+rect(79,6,5,4,steel)+rect(81,10,3,1,wet)+
  rect(0,10,5,42,dark)+rect(67,10,5,42,dark)+rect(68,10,1,42,steel)+
  rect(9,11,25,3,'#987b50')+rect(10,11,23,2,'#fff0ac')+
  '<path fill="#ffe8a1" opacity=".09" d="M10 13h23l18 38H0V30z"/>';
const pavement=rect(0,51,168,13,'#465453')+rect(80,51,88,13,'#33525d')+
  repeat(10,i=>rect(i*18,51,1,13,'#2a3b40'))+rect(0,58,168,1,dark)+
  repeat(24,i=>rect(77+i*23%90,52+i*13%11,2+i%8,1,i%4?'#537980':'#83a7a4'))+
  rect(5,48,7,5,dark)+rect(5,48,7,2,gold)+rect(138,48,8,5,dark)+rect(138,48,8,2,gold);
const wheel=(x:number)=>rect(x-3,44,7,9,dark)+rect(x-4,45,9,7,dark)+rect(x-2,46,5,5,'#79918f')+rect(x-1,47,3,3,'#29373c');
const pad=(x:number,c:string)=>rect(x-4,26,9,3,dark)+rect(x-3,26,7,2,c);
const vehicle=rect(0,29,40,17,dark)+rect(2,28,36,18,dark)+rect(1,30,38,13,'#c6783d')+
  rect(1,30,37,2,'#ffdc8a')+rect(2,32,35,8,'#e7a154')+
  rect(3,33,18,8,'#f7d7a3')+rect(4,34,16,6,'#af6947')+
  rect(7,35,2,4,'#f8dda7')+rect(10,35,2,4,'#f8dda7')+rect(13,35,2,4,'#f8dda7')+
  rect(23,30,1,13,'#a46034')+rect(26,31,12,4,dark)+rect(27,32,10,2,steel)+
  rect(28,31,1,4,'#92a4a0')+rect(35,31,1,4,'#92a4a0')+
  rect(27,36,10,4,'#fff0ce')+rect(28,37,7,1,'#d47f78')+rect(28,39,4,1,'#d47f78')+
  rect(37,40,3,2,'#fff2a9')+rect(0,38,2,3,'#ff9570')+rect(0,44,41,2,'#627477')+
  wheel(7)+wheel(32)+pad(7,gold)+pad(32,wet);
export function rainArt(stop:Stop){
  const hit=stop==='edge'?26:53;
  const drip=rect(82,11,1,5,wet)+rect(81,14,3,3,wet)+rect(82,17,1,1,'#fff')+
    rect(81,hit-4,3,3,wet)+rect(82,hit-5,1,3,'#ecfffb')+rect(78,hit-3,1,1,wet)+rect(86,hit-3,1,1,wet)+
    rect(79,hit-1,7,1,wet);
  return `<svg class="rain-art" role="img" aria-label="${tr(view.cartAlt)} ${tr(positions[stop].alt)}" viewBox="0 0 168 64" shape-rendering="crispEdges">
    ${rect(0,0,168,64,'#395962')+skyline+rain+shelter+pavement}
    ${stop==='inside'?rect(18,53,14,1,'#263a40')+rect(43,53,13,1,'#263a40'):''}
    <g data-cart="${stop}" transform="translate(${offset[stop]} 0)">${vehicle}</g>${drip}</svg>`;
}
