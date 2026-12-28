import {demo} from './copy.json';

export type Toy=keyof typeof demo.toys;
export const toys=(Object.keys(demo.toys) as Toy[]).sort((a,b)=>Number(demo.toys[a].start)-Number(demo.toys[b].start));
export interface Board {cat:number; cells:Toy[][]; asleep:boolean; pillow?:Toy}
const initial=():Board=>({cat:-1,cells:toys.map(t=>[t]),asleep:false});
export const adjacent=(a:number,b:number)=>a===-1?b===3:
  Math.abs(a%3-b%3)+Math.abs(Math.floor(a/3)-Math.floor(b/3))===1;
export const canLand=(b:Board,from:number,to:number)=>adjacent(from,to)&&to!==b.cat&&b.cells[to].length<2;
export function inventory(b:Board){
  const present=new Set(b.cells.flat());
  return {top:toys.filter(t=>present.has(t)),floor:toys.filter(t=>!present.has(t))};
}
export function ending(b:Board):keyof typeof demo.ending {
  if(!b.asleep)throw Error(demo.photo.awake.zh);
  const count=inventory(b).top.length;
  if(b.pillow==='seal')return count===1?'lastSeal':'seal';
  if(b.pillow)return count===1?'last':'pillow';
  if(!count)return 'empty';
  if(count===6)return 'all';
  return b.cells.filter(c=>c.length===1).length===5?'seat':'plain';
}

// A journal letter encodes the actual cell(s), never a toy, a pose or a reward.
// A reach is folded into the next operation: it has no persistent effect.
const letters='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz012';
export const jump=(cell:number)=>cell;
export const push=(cell:number)=>6+cell;
export const move=(from:number,to:number)=>12+6*from+to;
export const sleep=(cell=-1)=>49+cell;
function apply(b:Board,op:number){
  const fail=()=>{throw Error(demo.photo.invalid.zh)};
  if(b.asleep||!Number.isInteger(op)||op<0||op>=letters.length)return fail();
  if(op===sleep()){
    if(b.cat===-1)return fail();
    b.asleep=true;return;
  }
  const cell=op<12?op%6:op<48?Math.floor((op-12)/6):op-49;
  if(!adjacent(b.cat,cell))return fail();
  const stack=b.cells[cell],toy=stack.at(-1);
  if(op<6){
    if(toy)return fail();
    b.cat=cell;
  }else if(!toy)return fail();
  else if(op<12)stack.pop();
  else if(op<48){
    if(!canLand(b,cell,op%6))return fail();
    stack.pop();b.cells[op%6].push(toy);
  }else{
    if(b.cat===-1)return fail();
    b.asleep=true;b.pillow=toy;
  }
}
export function replayPhoto(proof:string):Board{
  // For each remaining count k there is only one surviving set along a path.
  // Sum k! * (1 + empty cells) over occupancy vectors in {0,1,2}^6, k=sum<=6.
  // At most 358045 awake boards. One final sleep replaces the initial offset.
  if(typeof proof!=='string'||proof.length>358045)throw Error(demo.photo.invalid.zh);
  const board=initial();
  for(const ch of proof)apply(board,letters.indexOf(ch));
  if(!board.asleep)throw Error(demo.photo.awake.zh);
  return board;
}
export class Play {
  readonly board=initial();
  private keys=[JSON.stringify(this.board)];
  private seen=new Map([[this.keys[0],0]]);
  private steps:string[]=[];
  get proof(){return this.steps.join('')}
  act(op:number){
    apply(this.board,op);
    const key=JSON.stringify(this.board),at=this.seen.get(key);
    if(at!==undefined){
      // Erase loops as they happen. Floor membership is implicit in the stacks.
      while(this.keys.length>at+1)this.seen.delete(this.keys.pop()!);
      this.steps.length=at;
    }else{
      this.seen.set(key,this.keys.length);this.keys.push(key);this.steps.push(letters[op]);
    }
  }
}
