// VERBATIM copy of the refresh lock as it was in src/app.ts before step 2-4b (the file as it was after step 2-4a): lines 221-226.
// Wrapped in a factory because in app.ts these are statements of the big closure; closeOpenSwipe and closeMenu (the app.ts wrapper for controls.closeMenu)
// come in through env. Generated with sed from the old file: sed -n '221,226p'. The lines that are not a copy are this header, the factory line,
// the destructuring line, the return line and the closing brace.
export function oldRefreshLock(env: { closeOpenSwipe: () => void; closeMenu: () => void }): (on: boolean) => void {
  const closeOpenSwipe = env.closeOpenSwipe, closeMenu = env.closeMenu;
  var LOCK_SEL='.sort,#list,#recipes,.syncfoot,#menu,#menuBtn,#layoutToggle,#toastUndo';
  function setRefreshLock(on:boolean){
    document.documentElement.classList.toggle('ptrlock',on);
    if(on){closeOpenSwipe();closeMenu();}
    document.querySelectorAll<HTMLElement>(LOCK_SEL).forEach(function(el){el.inert=on;});
  }
  return setRefreshLock;
}
