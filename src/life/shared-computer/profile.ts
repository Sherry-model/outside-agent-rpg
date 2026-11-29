import nodes from './nodes.json';
import threads from './threads.json';
import semantic from './semantic.json';
import type {ReadingProfile} from '../reading-threads/types';

export const sharedComputer = {id: 'production', nodes, threads, semantic} as ReadingProfile;
