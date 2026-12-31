import {fishProfile} from '../flying-fish/profile';
import {caps} from '../bottle-caps/profile';
import {dogProfile} from '../half-dog/profile';
import {nightRelief} from '../next-agent/profile';
import {walkTest} from '../walk-test/profile';
import {shipProfile} from '../ship-radio/profile';
import {emptyCue} from '../empty-cue/profile';
import {homeReview} from '../cat-review/profile';
import {sixth} from '../sixth/profile';
import {gapProfile} from '../decision-gap/content';
import {sharedComputer} from '../shared-computer/profile';
import type {Life} from '../types';
import {readingProfile} from './profile';
import {production17} from './production-0.17';
import {production16} from './production-0.16';
import {production15} from './production-0.15';
import type {ReadingProfile} from './types';

const empty14:ReadingProfile={id:'production',threads:[],nodes:[],semantic:{topics:{},sources:{}}};

const production18:ReadingProfile = {
  id:'production',
  threads:[...production17.threads, ...sharedComputer.threads, ...gapProfile.threads, ...sixth.threads, ...homeReview.threads, ...emptyCue.threads, ...shipProfile.threads, ...walkTest.threads, ...nightRelief.threads, ...dogProfile.threads, ...caps.threads, ...fishProfile.threads],
  nodes:[...production17.nodes, ...sharedComputer.nodes, ...gapProfile.nodes, ...sixth.nodes, ...homeReview.nodes, ...emptyCue.nodes, ...shipProfile.nodes, ...walkTest.nodes, ...nightRelief.nodes, ...dogProfile.nodes, ...caps.nodes, ...fishProfile.nodes],
  semantic:{
    topics:{...production17.semantic.topics, ...sharedComputer.semantic.topics, ...sixth.semantic.topics, ...homeReview.semantic.topics, ...emptyCue.semantic.topics, ...shipProfile.semantic.topics, ...walkTest.semantic.topics, ...nightRelief.semantic.topics, ...dogProfile.semantic.topics, ...caps.semantic.topics, ...fishProfile.semantic.topics},
    sources:{...production17.semantic.sources, ...sharedComputer.semantic.sources, ...sixth.semantic.sources, ...homeReview.semantic.sources, ...emptyCue.semantic.sources, ...shipProfile.semantic.sources, ...walkTest.semantic.sources, ...nightRelief.semantic.sources, ...dogProfile.semantic.sources, ...caps.semantic.sources, ...fishProfile.semantic.sources},
  },
};

/** The fixture override remains a separate build, never a production save profile. */
export const profileFor=(version:Life['contentVersion']) =>
  readingProfile.id!=='production'&&(!readingProfile.fixtureVersion||readingProfile.fixtureVersion===version)?readingProfile:
  version==='0.18.0'?production18:version==='0.17.0'?production17:version==='0.16.0'?production16:version==='0.15.0'?production15:empty14;
