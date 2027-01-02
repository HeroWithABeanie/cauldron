import { CAT_HTML } from './categories';
import * as store from './store';
import { refresh as syncRefresh, lastSyncDate } from './sync';
import { initPullToRefresh, createRefreshLock, type PullOptions, type RefreshLockCtx } from './pulltorefresh';
import { noMotion, shakeOnInvalid } from './ui';
import { showToast, hideToast } from './toast';
import { initDialogs } from './dialogs';
import { sortedItems as sortItems, sortedRecipes as sortRecipes } from './sorting';
import { closeOpenSwipe, initSwipe } from './swipe';
import { fitAll, fitRTiles, watchGridWidth } from './tiles';
import { keyFor } from './rowfx';
import { nameCandidates as findNames, brandCandidates as findBrands, makeSuggest as makeSuggestFor } from './suggest';
import { enableDrag as dragReorder } from './drag';
import { topLine as topLineFor } from './viewtext';
import { createRecipeChips, type RecipeChipsCtx } from './chips';
import { withAnim as animWith, type AnimState } from './anim';
import { closeTips } from './tips';
import { applyListFilter as filterList, applyRecipeFilter as filterRecipes, type FilterState } from './filter';
import { createListView, flipListLayout, type ListViewCtx, type ListLayoutCtx } from './listview';
import { createRecipeView, flipRecipeLayout, type RecipeViewCtx, type RecipeLayoutCtx } from './recipeview';
import { animateTabIcon, setSwapAll } from './tabicon';
import { createSearch, type SearchCtx } from './search';
import { createCuisineFilter, type CuisineFilterCtx } from './cuisinefilter';
import { createConfirms, type Confirms, type ConfirmsCtx } from './confirms';
import { createItemDialogs, type ItemDialogs, type ItemDialogsCtx } from './itemdialogs';
import { createRecipeDialogs, type RecipeDialogsCtx } from './recipedialogs';
import { createRecipeEdit, type RecipeEdit, type RecipeEditCtx } from './recipeedit';
import { createControls, type Controls, type ControlsCtx } from './controls';
import { createThemeSwitch } from './theme';
import { suspendMenu } from './menu';
import { createTabs, type TabsCtx } from './tabs';
import { createViewport, trackVisualViewport, type ViewportCtx } from './viewport';
import { createItemActions, type ItemActionsCtx } from './itemactions';
import { createAdding, type AddingCtx } from './adding';
import { createItemHistory, type ItemHistoryCtx } from './history';
import { createListSort, type ListSortCtx } from './listsort';
import { linkedToRecipe as linkedTo, listedPortions as portionsListed, recipeCardEl as recipeCardFor, ensureOpt, pressFlash } from './recipelinks';
import { createRecipeForm, type RecipeFormCtx } from './recipeform';
import { createScan, type ScanCtx } from './scan';
import { recognizeRecipePhoto } from './scanocr';
import { watchFonts, type FontFitCtx } from './fontfit';
import { loadState, LKEY, RLKEY } from './state';
import { byId } from './dom';
import { seedHistory, fillRecipePortions, fillSourceAmounts } from './startup';
import { watchRemote, type RemoteCtx } from './remote';
import type { Item, Recipe } from './types';

(function(){
  const APP_VERSION=__APP_VERSION__;
  window.APP_VERSION=APP_VERSION;
  // The data lives in store.ts: one array per kind that is only ever changed in place (see store.setList).
  const items=store.items,recipes=store.recipes,itemHistory=store.history;
  const list=byId("list"),
      input=byId<HTMLInputElement>("input"),
      clearBtn=byId("clear");


  function save(){store.save('items');}
  // Every item you have ever added is remembered here, even after it is deleted from the list or a recipe.
  function saveHist(){store.save('history');}
  const historyCtx:ItemHistoryCtx={itemHistory:itemHistory,saveHist:saveHist};
  const historyService=createItemHistory(historyCtx);

  // Circular modules: each is needed by a context that is created before it (the item and recipe windows need
  // openDiscard from the confirms module, the views and item actions need syncClear from controls, and so on),
  // so no creation order avoids the circle. They are declared here and assigned where they are created below;
  // contexts that need them call them through function properties, which resolve the reference at call time -
  // by then every module exists.
  let itemDialogs:ItemDialogs;
  let recipeEdit:RecipeEdit;
  let confirms:Confirms;
  let controls:Controls;

  const state=loadState();
  createThemeSwitch({root:document.documentElement,switchEl:byId('themeSwitch'),autoEl:byId<HTMLInputElement>('themeAuto')});
  function sortedItems(){return sortItems(items,state.sortMode);}

  // ---- Grid layout (alternative to the list layout, chosen with the button next to the search button) ----
  function topLine(it:Item){return topLineFor(it,state.sortMode);}
  window.addEventListener('resize',fitAll);
  // The Shopping list on screen (drawing, tick animation) lives in listview.ts; it reads this state through getters.
  const listViewCtx:ListViewCtx={get list(){return list;},get items(){return items;},get recipes(){return recipes;},state:state,
    sortedItems:sortedItems,topLine:topLine,save:save,syncClear:function(){controls.syncClear();},applyListFilter:applyListFilter};
  const listView=createListView(listViewCtx);
  const listSortCtx:ListSortCtx={state:state,list:list,render:listView.render};
  createListSort(listSortCtx);
  initSwipe();

  const addingCtx:AddingCtx={items:items,itemHistory:itemHistory,history:historyService,input:input,get dlgItem(){return dlgItem;},get addSuggest(){return addSuggest;},save:save,saveHist:saveHist,render:listView.render,withAnim:withAnim,showToast:showToast,openItemDialog:openItemDialog,openDesc:function(it){itemDialogs.openDesc(it);}};
  const adding=createAdding(addingCtx);
  clearBtn.addEventListener("click",function(){confirms.openRemoveChecked();});

  saveR();
  function saveR(){store.save('recipes');}
  const recipesEl=byId('recipes'),unitHTML=byId('unit').innerHTML;

  const dlgView=byId<HTMLDialogElement>('dlgView'),viewList=byId('viewList');
  // A change that really goes through (added, removed, edited, deleted, put on the shopping list) used to end the search.
  // The search now lives in the hamburger menu and the list stays tappable while filtering, so these callbacks deliberately
  // leave the search and its filter open; the modules keep calling them because their reference code does.
  function dismissSearch(){ /* the nested search stays open on item changes */ }

  window.addEventListener('resize',fitRTiles);
  // Tile names are fitted again whenever fonts finish loading (fontfit.ts).
  const fontFitCtx:FontFitCtx={fitAll:fitAll,fitRTiles:fitRTiles};
  watchFonts(fontFitCtx);
  // The tiles also change width without a window resize (a scrollbar appears or disappears while searching): fit the names again then too.
  watchGridWidth([list,recipesEl],function(){fitAll();fitRTiles();});
  // The Recipes tab (cards or tiles, swipe to add to the Shopping list) and the recipe window live in recipeview.ts; it reads this state through getters.
  const recipeViewCtx:RecipeViewCtx={recipesEl:recipesEl,dlgView:dlgView,viewList:viewList,get recipes(){return recipes;},get items(){return items;},state:state,
    sortedRecipes:sortedRecipes,save:save,saveR:saveR,render:listView.render,applyRecipeFilter:applyRecipeFilter,syncClear:function(){controls.syncClear();},dismissSearch:dismissSearch,enableDrag:enableDrag,openRecipeEdit:function(r,it){recipeEdit.openRecipeEdit(r,it);},showToast:showToast};
  const recipeView=createRecipeView(recipeViewCtx);
  dlgView.addEventListener('click',function(ev){if(ev.target===dlgView)dlgView.close();});
  byId('viewClose').addEventListener('click',function(){dlgView.close();});
  pressFlash(byId('vAdd'),function(){const vt=recipeView.getTarget();if(vt)recipeDialogs.openIngredient(vt);});
  pressFlash(byId('vEdit'),function(){const vt=recipeView.getTarget();if(vt)recipeDialogs.openChange(vt);});
  pressFlash(byId('vDel'),function(){const vt=recipeView.getTarget();if(vt)confirms.openDelete(vt);});
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){if(dlgView.open)recipeView.fitView();});



  byId('addCat').innerHTML=CAT_HTML;
  const COOK_HTML='<optgroup label="Cooking"><option value="pinch">pinch</option><option value="tbsp">tablespoons (tbsp)</option><option value="tsp">teaspoons (tsp)</option></optgroup>';
  byId<HTMLSelectElement>('unit').value='pcs';
  trackVisualViewport();

  // The Add recipe window (form, Close button, tap on the backdrop, clearing the fields on close) lives in recipeform.ts.
  const recipeFormCtx:RecipeFormCtx={recipes:recipes,saveR:saveR,withAnim:withAnim,renderRecipes:recipeView.renderRecipes,identifierEl:byId<HTMLInputElement>('recipeIdentifier'),labelsEl:byId<HTMLSelectElement>('recipeLabels')};
  const recipeForm=createRecipeForm(recipeFormCtx);
  const scanCtx:ScanCtx={recipes:recipes,saveR:saveR,withAnim:withAnim,renderRecipes:recipeView.renderRecipes,recognize:recognizeRecipePhoto,showToast:showToast,closeMenu:function(){controls.closeMenu();},openDiscard:function(then){confirms.openDiscard(then);}};
  const scan=createScan(scanCtx);
  byId('addManualBtn').addEventListener('click',function(){controls.closeMenu();recipeForm.open();});
  byId('addScanBtn').addEventListener('click',function(){scan.pick();});

  // The Add ingredient, Add to Shopping list and Change name / portions windows (and addToShopping, which puts ingredients on the list)
  // live in recipedialogs.ts. items is the one shared list array; showToast comes in through here because toast.ts touches the page when imported.
  const recipeDialogsCtx:RecipeDialogsCtx={items:items,save:save,saveR:saveR,render:listView.render,renderRecipes:recipeView.renderRecipes,recordHistory:historyService.recordHistory,dismissSearch:dismissSearch,openDiscard:function(then){confirms.openDiscard(then);},ensureOpt:ensureOpt,linkedToRecipe:linkedToRecipe,listedPortions:listedPortions,makeSuggest:makeSuggest,showToast:showToast,viewList:viewList,unitHTML:unitHTML,COOK_HTML:COOK_HTML,changeIdentifierEl:byId<HTMLInputElement>('changeIdentifier'),changeLabelsEl:byId<HTMLSelectElement>('changeLabels')};
  const recipeDialogs=createRecipeDialogs(recipeDialogsCtx);
  recipesEl.addEventListener('recipeshop',function(ev){recipeDialogs.openShop((ev as CustomEvent<Recipe>).detail);});

  const dlgItem=byId<HTMLDialogElement>('dlgItem');
  byId('openItem').addEventListener('click',function(){
    if(state.currentView==='recipes'){controls.toggleAddMenu();return;}
    openItemDialog();
  });
  function openItemDialog(){
    dlgItem.showModal();
    dlgItem.setAttribute('tabindex','-1');
    dlgItem.focus({preventScroll:true});
  }
  byId('dlgItemClose').addEventListener('click',function(){dlgItem.close();});
  dlgItem.addEventListener('click',function(ev){if(ev.target===dlgItem)dlgItem.close();});

  // The Description, Edit item, Unlink and Re-link windows live in itemdialogs.ts. They read the lists through getters (the lists get replaced)
  // and ask for the shared helpers; showToast comes in through here because toast.ts touches the page when it is imported.
  const itemDialogsCtx:ItemDialogsCtx={get items(){return items;},get recipes(){return recipes;},save:save,render:listView.render,recordHistory:historyService.recordHistory,openDiscard:function(then){confirms.openDiscard(then);},ensureOpt:ensureOpt,recipeCardEl:recipeCardEl,makeSuggest:makeSuggest,showToast:showToast,unitHTML:unitHTML,COOK_HTML:COOK_HTML};
  itemDialogs=createItemDialogs(itemDialogsCtx);
  list.addEventListener('itemdesc',function(ev){itemDialogs.openDesc((ev as CustomEvent<Item>).detail);});
  list.addEventListener('itemrelink',function(ev){itemDialogs.openRelink((ev as CustomEvent<Item>).detail);});

  document.addEventListener('click',closeTips);
  document.addEventListener('click',function(ev){
    const t=ev.target as Element,b=t.closest&&t.closest('button');
    if(b&&b.id!=='toastUndo')hideToast();
  },true);

  const filterState:FilterState={get list(){return list;},get recipesEl(){return recipesEl;},get items(){return items;},get recipes(){return recipes;},state:state};
  // In the grid layout the search highlights and hides tiles, so the names are fitted again afterwards.
  function applyListFilter(animate:boolean){filterList(filterState,animate);if(state.layoutMode==='grid')fitAll();}
  function applyRecipeFilter(animate:boolean){filterRecipes(filterState,animate);}

  const searchInput=byId<HTMLInputElement>('searchInput'),fabbar=byId('fabbar');
  // The search bar (open, close, typing, the hint animation) lives in search.ts. query and searchOpen stay here: the filters, the menu and the tabs read them too.
  const searchCtx:SearchCtx={state:state,searchInput:searchInput,fabbar:fabbar,applyListFilter:applyListFilter,applyRecipeFilter:applyRecipeFilter};
  const search=createSearch(searchCtx);

  // The cuisine filter of the Recipes tab (filter pill next to the recipe counter and its window) lives in cuisinefilter.ts.
  const cuisineFilterCtx:CuisineFilterCtx={state:state,applyRecipeFilter:applyRecipeFilter,onOpen:function(){if(controls)controls.closeMenu(false);}};
  const cuisineFilter=createCuisineFilter(cuisineFilterCtx);

  // A quantity field that is empty or invalid shakes (instead of the browser's own bubble).
  ['qty','editQty','reQty','ingQty'].forEach(function(id){shakeOnInvalid(byId<HTMLInputElement>(id));});



  const addSuggest=makeSuggest(input,byId('suggest'),null,byId<HTMLInputElement>('qty'),byId<HTMLSelectElement>('addCat'));
  function nameCandidates(q:string,limit?:number){return findNames(q,limit,items,recipes,itemHistory);}
  // The Brand fields of the four item windows suggest the brands used before: on the list, in a recipe or in the history (no source label, nothing else is filled in).
  function brandCandidates(q:string,limit?:number){return findBrands(q,limit,items,recipes,itemHistory);}
  function brandSuggest(inpId:string,boxId:string,dlgId:string){const s=makeSuggestFor(byId<HTMLInputElement>(inpId),byId(boxId),null,{value:1},null,brandCandidates);byId(dlgId).addEventListener('close',s.hide);}
  brandSuggest('brand','suggestB','dlgItem');brandSuggest('editBrand','suggestEB','dlgEdit');brandSuggest('ingBrand','suggestRB','dlg');brandSuggest('reBrand','suggestREB','dlgRecipeEdit');
  dlgItem.addEventListener('close',function(){
    addSuggest.hide();
    byId<HTMLInputElement>('qty').value='';byId<HTMLSelectElement>('unit').value='pcs';
    input.value='';byId<HTMLSelectElement>('addCat').value='';byId<HTMLInputElement>('brand').value='';
  });

  const dlgClosers:Record<string, () => void>={dlgDesc:function(){itemDialogs.requestCloseDesc();},dlgEdit:function(){itemDialogs.requestCloseEdit();},dlgRecipeEdit:function(){recipeEdit.requestCloseRE();},dlgAddList:function(){recipeDialogs.onAddListNo();},dlgChange:function(){recipeDialogs.requestCloseChange();},dlgScan:function(){scan.requestCloseScan();},dlgScanPreview:function(){scan.requestClosePreview();}};
  initDialogs(dlgClosers);

  document.addEventListener('touchstart',function(){},{passive:true});

  function sortedRecipes(){return sortRecipes(recipes,state.rsort);}
  const recipeChipsCtx:RecipeChipsCtx={state:state,recipesEl:recipesEl,renderRecipes:recipeView.renderRecipes};
  createRecipeChips(recipeChipsCtx);

  setSwapAll();
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(setSwapAll);

  const uncheckBtn=byId('uncheck');
  const wipeBtn=byId('wipe');
  const itemActionsCtx:ItemActionsCtx={items:items,recipes:recipes,list:list,uncheckBtn:uncheckBtn,save:save,saveR:saveR,render:listView.render,renderRecipes:recipeView.renderRecipes,dismissSearch:dismissSearch,withAnim:withAnim,showToast:showToast,syncClear:function(){controls.syncClear();},reorderSoon:listView.reorderSoon,keyFor:keyFor};
  const itemActions=createItemActions(itemActionsCtx);
  list.addEventListener('itemdelete',function(ev){const e=ev as CustomEvent<{it:Item;anim?:boolean}>;itemActions.deleteItem(e.detail.it,e.detail.anim);});
  list.addEventListener('itemchecked',function(ev){itemActions.checkedToast((ev as CustomEvent<Item>).detail);});

  // The four confirmation windows (delete recipe, discard changes, clear list, remove checked) live in confirms.ts.
  const confirmsCtx:ConfirmsCtx={items:items,wipeBtn:wipeBtn,dismissSearch:dismissSearch,performDelete:itemActions.performDelete,doWipe:itemActions.doWipe,removeChecked:itemActions.removeChecked};
  confirms=createConfirms(confirmsCtx);

  function enableDrag(grip:HTMLElement,li:HTMLElement,ul:HTMLElement,r:Recipe){dragReorder(grip,li,ul,r,function(){return !!state.query.trim();},function(){saveR();recipeView.renderRecipes();});}

  function makeSuggest(inp:HTMLInputElement,box:HTMLElement,unitSel:unknown,qtySel:{value:unknown;focus?:()=>void},catSel:{value:string}|null,overwriteCat?:boolean){return makeSuggestFor(inp,box,unitSel,qtySel,catSel,nameCandidates,overwriteCat);}

  // Which recipes the items on the list came from, and the recipe card of the Unlink / Re-link / Edit item windows, live in recipelinks.ts (the lists are passed in).
  function linkedToRecipe(r:Recipe){return linkedTo(items,r);}
  function listedPortions(r:Recipe){return portionsListed(items,r);}
  function recipeCardEl(f:{id:number|string;name:string}){return recipeCardFor(recipes,f);}

  const controlsCtx:ControlsCtx={items:items,recipes:recipes,state:state,fabbar:fabbar,wipeBtn:wipeBtn,clearBtn:clearBtn,uncheckBtn:uncheckBtn,openSearch:search.open,closeSearch:search.close,closeFilter:function(){cuisineFilter.close(false);}};
  controls=createControls(controlsCtx);
  const recipeLayoutCtx:RecipeLayoutCtx={state:state,RLKEY:RLKEY,syncLayoutBtn:controls.syncLayoutBtn,renderRecipes:recipeView.renderRecipes};
  const listLayoutCtx:ListLayoutCtx={state:state,LKEY:LKEY,syncLayoutBtn:controls.syncLayoutBtn,render:listView.render};
  byId('layoutSwitch').addEventListener('click',function(){
    if(state.currentView==='recipes')flipRecipeLayout(recipeLayoutCtx);
    else flipListLayout(listLayoutCtx);
  });
  byId('recipeLayoutBtn').addEventListener('click',function(){flipRecipeLayout(recipeLayoutCtx);});
  byId('layoutBtnRow').addEventListener('click',function(){flipListLayout(listLayoutCtx);});
  // A tab change ends both overlays: the hamburger menu and its nested search (including the filter).
  const tabsCtx:TabsCtx={state:state,syncClear:controls.syncClear,updateRow:search.updateRow,closeSearch:function(c:boolean){controls.closeMenu(c);},closeOpenSwipe:closeOpenSwipe,setSwapAll:setSwapAll,fitAll:fitAll,fitRTiles:fitRTiles,animateTabIcon:animateTabIcon};
  createTabs(tabsCtx);

  seedHistory(items,recipes,itemHistory,historyService.recordHistory);
  // Data from the server (sync.ts calls store.replaceAll / store.applyChanges): the store has already updated and
  // saved the list, so all that is left to do here is to redraw.
  const remoteCtx:RemoteCtx={subscribe:store.onRemoteChange,withAnim:withAnim,render:listView.render,renderRecipes:recipeView.renderRecipes};
  watchRemote(remoteCtx);
  // A description that was saved or undone adds or removes the dot on the drawn item, without drawing the list again.
  store.onLocalChange('items',listView.syncDots);
  // A list that cannot be saved (storage full or blocked) is reported once until a save works again (store.ts).
  store.onSaveError(function(){showToast('Could not save. Storage is full or blocked on this device.');});


  const viewportCtx:ViewportCtx={list:list,recipesEl:recipesEl,searchInput:searchInput,onKeyboardOpen:function(){suspendMenu(fabbar,byId('menuBtn'));}};
  createViewport(viewportCtx);

  const recipeEditCtx:RecipeEditCtx={items:items,dismissSearch:dismissSearch,recordHistory:historyService.recordHistory,save:save,saveR:saveR,showToast:showToast,openDiscard:function(then){confirms.openDiscard(then);},ensureOpt:ensureOpt,makeSuggest:makeSuggest,recipeCardEl:recipeCardEl,unitHTML:unitHTML,COOK_HTML:COOK_HTML};
  recipeEdit=createRecipeEdit(recipeEditCtx);
  byId('dlgRecipeEdit').addEventListener('recipeeditchange',function(){recipeView.renderRecipes();listView.render();});

  fillRecipePortions(items,recipes);
  fillSourceAmounts(items);
  save();

  // ---- Smooth changes: items or recipes that arrive from the server (or that you add yourself) are animated ----
  // Own deletions already have the swipe animation, so only deletions made on the server play the reverse animation.
  const animState:AnimState={get list(){return list;},get recipesEl(){return recipesEl;},state:state};
  function withAnim(kind:string,fn:()=>void,lock?:boolean){animWith(animState,kind,fn,lock);}

  // ---- Pull to refresh (pulltorefresh.ts): pull a list down from its top to check the server and update the copy on this device ----
  // While a manual refresh runs, createRefreshLock locks the rest of the screen (pulltorefresh.ts says what stays usable).
  const refreshLockCtx:RefreshLockCtx={closeOpenSwipe:closeOpenSwipe,closeMenu:controls.closeMenu};
  const pullOptions:PullOptions={scrollers:document.querySelectorAll('.scroller'),refresh:syncRefresh,lastSyncDate:lastSyncDate,noMotion:noMotion,setLock:createRefreshLock(refreshLockCtx)};
  initPullToRefresh(pullOptions);

  listView.render();
  recipeView.renderRecipes();
})();
