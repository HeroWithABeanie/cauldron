// VERBATIM copy of the store.onRemoteChange callback as it was in src/app.ts before step 2-4b (the file as it was after step 2-4a): lines 195-202.
// Wrapped in a factory because in app.ts this is a statement of the big closure; store, withAnim, listView and recipeView come in through env.
// Generated with sed from the old file: sed -n '195,202p'. The lines that are not a copy are this header, the factory line, the destructuring line and the closing brace.
export function oldRemote(env: { store: { onRemoteChange: (cb: (kind: string, how: string) => void) => unknown }; withAnim: (kind: string, fn: () => void, lock?: boolean) => void; listView: { render: () => void }; recipeView: { renderRecipes: () => void } }): void {
  const store = env.store, withAnim = env.withAnim, listView = env.listView, recipeView = env.recipeView;
  store.onRemoteChange(function(kind,how){
    if(kind==='items'){
      if(how==='apply')withAnim('list',listView.render,true);else listView.render();
    }else if(kind==='recipes'){
      if(how==='apply')withAnim('recipes',function(){recipeView.renderRecipes();listView.render();},true);
      else{recipeView.renderRecipes();listView.render();}
    }
  });
}
