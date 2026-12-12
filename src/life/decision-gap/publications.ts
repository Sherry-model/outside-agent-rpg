import {publications} from '../publications/profile';
import type {PublicationProfile} from '../publications/types';
import {gapSummary} from './posts';
const gapPurchaseNodes=['a','b','unknown'].map(answer=>'gap_choose_'+answer);
export const gapPublications:PublicationProfile={
  ...publications,branches:{...publications.branches,gap_purchase:gapPurchaseNodes},
  posts:[...publications.posts,gapSummary],links:[...publications.links,...gapPurchaseNodes.flatMap(node=>
    ['a','b'].map(plan=>({node,choice:node.replace('choose','buy')+'_'+plan,post:gapSummary.id,onDelivery:'gap_return'})))],
};
