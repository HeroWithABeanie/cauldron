// VERBATIM copy of the shared variables as they were in src/app.js before step 1d-2 (v76): line 52 (the saved Shopping list sort), lines 57-60
// (the saved layouts), line 74 (currentView, sliding), line 146 (query, searchOpen) and lines 174-175 (the saved Recipes sort). Wrapped in a
// factory because in app.js these are variables of the big closure; the wrapper returns them. Generated with sed from the old file, see the test.
// @ts-nocheck
import { loadListSort } from '../../src/listsort';
import { RORDER } from '../../src/chips';

export function makeOldState() {
  var sortMode=loadListSort();
  var LKEY='shopping-list-layout',layoutMode='list';
  try{if(localStorage.getItem(LKEY)==='grid')layoutMode='grid';}catch(e){}
  var RLKEY='shopping-list-recipe-layout',recipeLayout='card';
  try{if(localStorage.getItem(RLKEY)==='tile')recipeLayout='tile';}catch(e){}
  var currentView='list',sliding=false;
  var query='',searchOpen=false;
  var rsort='az';
  try{var rs=localStorage.getItem('shopping-list-rsort');if(RORDER.indexOf(rs)>-1)rsort=rs;}catch(e){}
  return { layoutMode: layoutMode, recipeLayout: recipeLayout, sortMode: sortMode, rsort: rsort, currentView: currentView, sliding: sliding, query: query, searchOpen: searchOpen, LKEY: LKEY, RLKEY: RLKEY };
}
