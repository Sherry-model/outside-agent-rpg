import names from './call-slip/floors.json';
import {post as north} from './call-slip/copy.json';
import handoff from './empty-cue/floors.json';
import {post as handoffPost} from './empty-cue/copy.json';
import gigs from './walk-test/floors.json';
import {post as gigPost} from './walk-test/copy.json';

// Keep translations and formatting tied to the same thread, floor and line.
const threads=new Map([
  ['north_window',{board:north.tag,floors:names}],
  ['temp_handoff',{board:handoffPost.board,floors:handoff}],
  ['embodied_gigs',{board:gigPost.board,floors:gigs}],
]);
export const numberedThread=(id:string|null)=>id?threads.get(id):undefined;
