import { CAT_HTML } from './categories';
import * as store from './store';
import { refresh as syncRefresh, lastSyncDate } from './sync';
import { initPullToRefresh } from './pulltorefresh';
import { noMotion, shakeOnInvalid } from './ui';
import { showToast, hideToast } from './toast';
import { initDialogs } from './dialogs';
import { sortedItems as sortItems, sortedRecipes as sortRecipes } from './sorting';
import { closeOpenSwipe, initSwipe } from './swipe';
import { fitAll, fitRTiles } from './tiles';
import { keyFor } from './rowfx';
import { nameCandidates as findNames, makeSuggest as makeSuggestFor } from './suggest';
import { enableDrag as dragReorder } from './drag';
import { topLine as topLineFor } from './viewtext';
import { createRecipeChips } from './chips';
import { withAnim as animWith } from './anim';
import { closeTips } from './tips';
import { applyListFilter as filterList, applyRecipeFilter as filterRecipes } from './filter';
import { createListView } from './listview';
import { createRecipeView } from './recipeview';
import { animateTabIcon, setSwapAll } from './tabicon';
import { createSearch } from './search';
import { createConfirms } from './confirms';
import { createItemDialogs } from './itemdialogs';
import { createRecipeDialogs } from './recipedialogs';
import { createRecipeEdit } from './recipeedit';
import { createControls } from './controls';
import { createTabs } from './tabs';
import { createViewport, trackVisualViewport } from './viewport';
import { createItemActions } from './itemactions';
import { createAdding } from './adding';
import { createListSort } from './listsort';
import { linkedToRecipe as linkedTo, listedPortions as portionsListed, recipeCardEl as recipeCardFor, ensureOpt, pressFlash } from './recipelinks';
import { createRecipeForm } from './recipeform';
import { watchFonts } from './fontfit';
import { loadState, LKEY, RLKEY } from './state';
import { byId } from './dom';
import type { Item, Recipe, RecipeItem, Unit } from './types';

(function(){
  var APP_VERSION=__APP_VERSION__;
  window.APP_VERSION=APP_VERSION;
  // The data lives in store.ts: one array per kind that is only ever changed in place (see store.setList).
  var items=store.items,recipes=store.recipes,itemHistory=store.history;
  var list=byId("list"),
      input=byId<HTMLInputElement>("input"),
      clearBtn=byId("clear");


  function save(){store.save('items');}
  // Every item you have ever added is remembered here, even after it is deleted from the list or a recipe.
  function saveHist(){store.save('history');}
  function recordHistory(entries:{text?:string;unit?:Unit;cat?:string}[]){adding.recordHistory(entries);}

  var state=loadState();
  function sortedItems(){return sortItems(items,state.sortMode);}
  createListSort({state:state,list:list,render:render});

  // ---- Grid layout (alternative to the list layout, chosen with the button next to the search button) ----
  function topLine(it:Item){return topLineFor(it,state.sortMode);}
  window.addEventListener('resize',fitAll);
  // The Shopping list on screen (drawing, tick animation) lives in listview.ts; it reads this state through getters.
  var listView=createListView({get list(){return list;},get items(){return items;},get recipes(){return recipes;},state:state,
    sortedItems:sortedItems,topLine:topLine,save:save,syncClear:syncClear,applyListFilter:applyListFilter,checkedToast:checkedToast,openDesc:openDesc,openRelink:openRelink,deleteItem:deleteItem});
  function reorderSoon(ms:number,its:Item|Item[]|null|undefined){listView.reorderSoon(ms,its);}
  function render(){listView.render();}
  function deleteItem(it:Item,anim?:boolean){itemActions.deleteItem(it,anim);}
  initSwipe();

  var adding=createAdding({items:items,itemHistory:itemHistory,input:input,get dlgItem(){return dlgItem;},get addSuggest(){return addSuggest;},save:save,saveHist:saveHist,render:render,withAnim:withAnim,showToast:showToast,openItemDialog:openItemDialog,openDesc:openDesc});
  clearBtn.addEventListener("click",function(){openRemoveChecked();});
  function removeChecked(){itemActions.removeChecked();}
  var tabs=createTabs({state:state,syncClear:syncClear,updateRow:updateRow,closeSearch:closeSearch,closeOpenSwipe:closeOpenSwipe,setSwapAll:setSwapAll,fitAll:fitAll,fitRTiles:fitRTiles,animateTabIcon:animateTabIcon});

  saveR();
  function saveR(){store.save('recipes');}
  var recipesEl=byId('recipes'),unitHTML=byId('unit').innerHTML;

  var dlgView=byId<HTMLDialogElement>('dlgView'),viewList=byId('viewList');
  // A change that really goes through (added, removed, edited, deleted, put on the shopping list) ends the search.
  // Cancelling or just looking at a recipe leaves it as it was.
  function dismissSearch(){if(state.searchOpen)closeSearch(true);}

  window.addEventListener('resize',fitRTiles);
  // Tile names are fitted again whenever fonts finish loading (fontfit.ts).
  watchFonts({fitAll:fitAll,fitRTiles:fitRTiles});
  // The Recipes tab (cards or tiles, swipe to add to the Shopping list) and the recipe window live in recipeview.ts; it reads this state through getters.
  var recipeView=createRecipeView({recipesEl:recipesEl,dlgView:dlgView,viewList:viewList,get recipes(){return recipes;},get items(){return items;},state:state,
    sortedRecipes:sortedRecipes,save:save,saveR:saveR,render:render,applyRecipeFilter:applyRecipeFilter,syncClear:syncClear,dismissSearch:dismissSearch,enableDrag:enableDrag,openShop:openShop,openRecipeEdit:openRecipeEdit,showToast:showToast});
  function renderRecipes(){recipeView.renderRecipes();}
  dlgView.addEventListener('click',function(ev){if(ev.target===dlgView)dlgView.close();});
  byId('viewClose').addEventListener('click',function(){dlgView.close();});
  pressFlash(byId('vAdd'),function(){var vt=recipeView.getTarget();if(vt)openIngredient(vt);});
  pressFlash(byId('vEdit'),function(){var vt=recipeView.getTarget();if(vt)openChange(vt);});
  pressFlash(byId('vDel'),function(){var vt=recipeView.getTarget();if(vt)openDelete(vt);});
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){if(dlgView.open)recipeView.fitView();});

  function addToShopping(list:{text:string;brand?:string;qty:number;unit:Unit;cat?:string}[],src:Recipe|null,sp:number,partial?:boolean){return recipeDialogs.addToShopping(list,src,sp,partial);}


  byId('addCat').innerHTML=CAT_HTML;
  var COOK_HTML='<optgroup label="Cooking"><option value="tsp">teaspoons (tsp)</option><option value="tbsp">tablespoons (tbsp)</option><option value="pinch">pinch</option></optgroup>';
  byId<HTMLSelectElement>('unit').value='pcs';
  trackVisualViewport();

  // The Add recipe window (form, Close button, tap on the backdrop, clearing the fields on close) lives in recipeform.ts.
  var recipeForm=createRecipeForm({recipes:recipes,saveR:saveR,withAnim:withAnim,renderRecipes:renderRecipes});

  // The Add ingredient, Add to Shopping list and Change name / portions windows (and addToShopping, which puts ingredients on the list)
  // live in recipedialogs.ts. items is the one shared list array; showToast comes in through here because toast.ts touches the page when imported.
  var recipeDialogs=createRecipeDialogs({items:items,save:save,saveR:saveR,render:render,renderRecipes:renderRecipes,recordHistory:recordHistory,dismissSearch:dismissSearch,openDiscard:openDiscard,openAddList:openAddList,ensureOpt:ensureOpt,linkedToRecipe:linkedToRecipe,listedPortions:listedPortions,makeSuggest:makeSuggest,showToast:showToast,viewList:viewList,unitHTML:unitHTML,COOK_HTML:COOK_HTML});
  function openIngredient(r:Recipe){recipeDialogs.openIngredient(r);}
  function openShop(r:Recipe){recipeDialogs.openShop(r);}
  function openChange(r:Recipe){recipeDialogs.openChange(r);}
  function requestCloseChange(){recipeDialogs.requestCloseChange();}

  var dlgItem=byId<HTMLDialogElement>('dlgItem');
  byId('openItem').addEventListener('click',function(){
    if(state.currentView==='recipes'){recipeForm.open();return;}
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
  var itemDialogs=createItemDialogs({get items(){return items;},get recipes(){return recipes;},save:save,render:render,recordHistory:recordHistory,openDiscard:openDiscard,ensureOpt:ensureOpt,recipeCardEl:recipeCardEl,makeSuggest:makeSuggest,showToast:showToast,unitHTML:unitHTML,COOK_HTML:COOK_HTML});
  function openDesc(it:Item){itemDialogs.openDesc(it);}
  function openRelink(it:Item,fromEdit?:boolean){itemDialogs.openRelink(it,fromEdit);}
  function requestCloseDesc(){itemDialogs.requestCloseDesc();}
  function requestCloseEdit(){itemDialogs.requestCloseEdit();}

  document.addEventListener('click',closeTips);
  document.addEventListener('click',function(ev){
    var t=ev.target as Element,b=t.closest&&t.closest('button');
    if(b&&b.id!=='toastUndo')hideToast();
  },true);

  var filterState={get list(){return list;},get recipesEl(){return recipesEl;},get items(){return items;},get recipes(){return recipes;},state:state};
  function applyListFilter(animate:boolean){filterList(filterState,animate);}
  function applyRecipeFilter(animate:boolean){filterRecipes(filterState,animate);}

  var searchInput=byId<HTMLInputElement>('searchInput'),fabbar=byId('fabbar');
  // The search bar (open, close, typing, the hint animation) lives in search.ts. query and searchOpen stay here: the filters, the menu and the tabs read them too.
  var search=createSearch({state:state,searchInput:searchInput,fabbar:fabbar,closeMenu:closeMenu,applyListFilter:applyListFilter,applyRecipeFilter:applyRecipeFilter});
  function closeSearch(animate:boolean){search.close(animate);}
  function updateRow(v:string){search.updateRow(v);}

  // A quantity field that is empty or invalid shakes (instead of the browser's own bubble).
  ['qty','editQty','reQty','ingQty'].forEach(function(id){shakeOnInvalid(byId<HTMLInputElement>(id));});



  var addSuggest=makeSuggest(input,byId('suggest'),null,byId<HTMLInputElement>('qty'),byId<HTMLSelectElement>('addCat'));
  function nameCandidates(q:string,limit?:number){return findNames(q,limit,items,recipes,itemHistory);}
  dlgItem.addEventListener('close',function(){
    addSuggest.hide();
    byId<HTMLInputElement>('qty').value='';byId<HTMLSelectElement>('unit').value='pcs';
    input.value='';byId<HTMLSelectElement>('addCat').value='';byId<HTMLInputElement>('brand').value='';
  });

  initDialogs({dlgDesc:function(){requestCloseDesc();},dlgEdit:function(){requestCloseEdit();},dlgRecipeEdit:function(){requestCloseRE();},dlgAddList:function(){onAddListNo();},dlgChange:function(){requestCloseChange();}});

  document.addEventListener('touchstart',function(){},{passive:true});

  function sortedRecipes(){return sortRecipes(recipes,state.rsort);}
  createRecipeChips({state:state,recipesEl:recipesEl,renderRecipes:renderRecipes});

  setSwapAll();
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(setSwapAll);

  // The five confirmation windows (delete recipe, discard changes, add to list?, clear list, remove checked) live in confirms.ts.
  var confirms=createConfirms({dismissSearch:dismissSearch,performDelete:performDelete,doWipe:doWipe,removeChecked:removeChecked,listedPortions:listedPortions,addToShopping:addToShopping,showToast:showToast,openIngredient:openIngredient});
  function openDelete(r:Recipe){confirms.openDelete(r);}
  function openDiscard(then:()=>void){confirms.openDiscard(then);}
  function openAddList(r:Recipe,item:RecipeItem|null){confirms.openAddList(r,item);}
  function onAddListNo(){confirms.onAddListNo();}
  function openWipe(){confirms.openWipe();}
  function openRemoveChecked(){confirms.openRemoveChecked();}
  function performDelete(r:Recipe){itemActions.performDelete(r);}

  function enableDrag(grip:HTMLElement,li:HTMLElement,ul:HTMLElement,r:Recipe){dragReorder(grip,li,ul,r,function(){return !!state.query.trim();},function(){saveR();renderRecipes();});}

  function makeSuggest(inp:HTMLInputElement,box:HTMLElement,unitSel:unknown,qtySel:{value:unknown;focus?:()=>void},catSel:{value:string}|null){return makeSuggestFor(inp,box,unitSel,qtySel,catSel,nameCandidates);}

  // Which recipes the items on the list came from, and the recipe card of the Unlink / Re-link / Edit item windows, live in recipelinks.ts (the lists are passed in).
  function linkedToRecipe(r:Recipe){return linkedTo(items,r);}
  function listedPortions(r:Recipe){return portionsListed(items,r);}
  function recipeCardEl(f:{id:number|string;name:string}){return recipeCardFor(recipes,f);}

  var uncheckBtn=byId('uncheck');
  var wipeBtn=byId('wipe');
  var itemActions=createItemActions({items:items,recipes:recipes,list:list,uncheckBtn:uncheckBtn,wipeBtn:wipeBtn,save:save,saveR:saveR,render:render,renderRecipes:renderRecipes,withAnim:withAnim,showToast:showToast,syncClear:syncClear,reorderSoon:reorderSoon,openWipe:openWipe,keyFor:keyFor});
  function checkedToast(it:Item){itemActions.checkedToast(it);}
  function doWipe(){itemActions.doWipe();}
  var controls=createControls({items:items,recipes:recipes,state:state,LKEY:LKEY,RLKEY:RLKEY,fabbar:fabbar,wipeBtn:wipeBtn,clearBtn:clearBtn,uncheckBtn:uncheckBtn,render:render,renderRecipes:renderRecipes,closeSearch:closeSearch});
  function syncClear(){controls.syncClear();}
  function closeMenu(){controls.closeMenu();}

  if(!itemHistory.length){
    var seed=items.map(function(i){return{text:i.text,unit:i.unit,cat:i.cat};});
    recipes.forEach(function(r){(r.items||[]).forEach(function(i){seed.push({text:i.text,unit:i.unit,cat:i.cat});});});
    if(seed.length)recordHistory(seed);
  }
  // Data from the server (sync.ts calls store.replaceAll / store.applyChanges): the store has already updated and
  // saved the list, so all that is left to do here is to redraw.
  store.onRemoteChange(function(kind,how){
    if(kind==='items'){
      if(how==='apply')withAnim('list',render,true);else render();
    }else if(kind==='recipes'){
      if(how==='apply')withAnim('recipes',function(){renderRecipes();render();},true);
      else{renderRecipes();render();}
    }
  });


  createViewport({list:list,recipesEl:recipesEl,searchInput:searchInput});

  var recipeEdit=createRecipeEdit({items:items,dismissSearch:dismissSearch,recordHistory:recordHistory,save:save,saveR:saveR,render:render,renderRecipes:renderRecipes,showToast:showToast,openDiscard:openDiscard,ensureOpt:ensureOpt,makeSuggest:makeSuggest,recipeCardEl:recipeCardEl,unitHTML:unitHTML,COOK_HTML:COOK_HTML});
  function openRecipeEdit(r:Recipe,it:RecipeItem){recipeEdit.openRecipeEdit(r,it);}
  function requestCloseRE(){recipeEdit.requestCloseRE();}

  items.forEach(function(it){
    (it.from||[]).forEach(function(f){
      if(f.rp===undefined){var rc=recipes.find(function(x){return x.id===f.id;});if(rc)f.rp=rc.portions;}
    });
  });
  save();

  // ---- Smooth changes: items or recipes that arrive from the server (or that you add yourself) are animated ----
  // Own deletions already have the swipe animation, so only deletions made on the server play the reverse animation.
  var animState={get list(){return list;},get recipesEl(){return recipesEl;},state:state};
  function withAnim(kind:string,fn:()=>void,lock?:boolean){animWith(animState,kind,fn,lock);}

  // ---- Pull to refresh: pull a list down from its top to check the server and update the copy on this device ----
  // While a manual refresh runs, everything except the tabs, the add buttons and search is locked (inert also
  // blocks keyboard use). Items, recipes, sort chips, layout buttons, the menu, the footer and Undo wait.
  var LOCK_SEL='.sort,#list,#recipes,.syncfoot,#menu,#menuBtn,#layoutToggle,#toastUndo';
  function setRefreshLock(on:boolean){
    document.documentElement.classList.toggle('ptrlock',on);
    if(on){closeOpenSwipe();closeMenu();}
    document.querySelectorAll<HTMLElement>(LOCK_SEL).forEach(function(el){el.inert=on;});
  }
  initPullToRefresh({scrollers:document.querySelectorAll('.scroller'),refresh:syncRefresh,lastSyncDate:lastSyncDate,noMotion:noMotion,setLock:setRefreshLock});

  render();
  renderRecipes();
})();
