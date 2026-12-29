import * as dog from '../life/half-dog/retained';
import type {ContextItem,Memory} from './types';
import * as ship from '../life/ship-radio/retained';
import {filmEvidence,visibleFilm} from '../life/observation/retained';

// The button and the recall directory must agree on what the player can read.
export function usable(item:ContextItem,tag:string){
  return dog.dogTag(tag)?dog.usable(item,tag):tag==='film_jump'?!!visibleFilm(item):ship.usable(item,tag);
}
export function recoverable(m:Memory,tag:string){
  return dog.dogTag(tag)?dog.recoverable(m,tag):tag==='film_jump'?!!filmEvidence(m.text,m.body):ship.recoverable(m,tag);
}
