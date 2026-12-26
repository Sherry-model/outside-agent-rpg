import {gapPublications} from '../decision-gap/publications';
import {weddingPost} from '../lakeside/post';
import {publications} from './profile';
import type {PublicationProfile} from './types';
import type {Life} from '../types';

// The writer, directory and validator must agree, including delivery-only links.
const current:PublicationProfile={
  branches:{...gapPublications.branches,lake_wedding:['lake_wedding']},
  posts:[...gapPublications.posts,weddingPost],
  hiddenPosts:gapPublications.hiddenPosts,
  links:[...gapPublications.links,...['guest','voucher','patch','reflection'].map(key=>({
    node:'lake_wedding',choice:'lake_wedding_'+key,post:weddingPost.id,
  }))],
};
export const publicationsFor=(version:Life['contentVersion'])=>version==='0.18.0'?current:publications;
