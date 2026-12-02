// VERBATIM copy of the two start-up clean-ups as they were in src/app.ts before step 2-4a (the file as it was after step 2-3): lines 191-195
// (the history seed) and 213-217 (the recipe portions of items). Wrapped in a factory because in app.ts these are statements of the big closure;
// items, recipes, itemHistory and adding.recordHistory come in through env. Generated with sed from the old file: sed -n '191,195p;213,217p'.
// The lines that are not a copy are this header, the factory line, the destructuring line, the comment between the blocks and the closing brace.
export function oldStartup(env: { items: any[]; recipes: any[]; itemHistory: any[]; adding: { recordHistory: (e: any[]) => void } }): void {
  const items = env.items, recipes = env.recipes, itemHistory = env.itemHistory, adding = env.adding;
  if(!itemHistory.length){
    var seed=items.map(function(i){return{text:i.text,unit:i.unit,cat:i.cat};});
    recipes.forEach(function(r){(r.items||[]).forEach(function(i: any){seed.push({text:i.text,unit:i.unit,cat:i.cat});});});
    if(seed.length)adding.recordHistory(seed);
  }
  // ... (the rest of app.ts runs here)
  items.forEach(function(it){
    (it.from||[]).forEach(function(f: any){
      if(f.rp===undefined){var rc=recipes.find(function(x){return x.id===f.id;});if(rc)f.rp=rc.portions;}
    });
  });
}
