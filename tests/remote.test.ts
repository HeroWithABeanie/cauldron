import { describe, it, expect } from 'vitest';
import { rng } from './helpers/fakepage';
import { watchRemote } from '../src/remote';
import { oldRemote } from './reference/oldRemote';

// A fake app: every call is written into one log, so old and new code can be compared call by call.
// mode says what withAnim does with the function it gets: run it at once, run it later (flush), or never run it.
type Mode = 'now' | 'later' | 'never';
function fakeApp(mode: Mode) {
  const log: string[] = [];
  let cb: ((kind: any, how: any) => void) | null = null;
  const later: (() => void)[] = [];
  const render = () => { log.push('render'); };
  const renderRecipes = () => { log.push('renderRecipes'); };
  const withAnim = (kind: string, fn: () => void, lock?: boolean) => {
    log.push('anim ' + kind + ' lock=' + lock + ' fn=' + (fn === render ? 'render' : 'other'));
    if (mode === 'now') fn(); else if (mode === 'later') later.push(fn);
  };
  const subscribe = (f: (kind: any, how: any) => void) => { log.push('subscribe'); cb = f; return () => { log.push('unsubscribe'); }; };
  return { log, render, renderRecipes, withAnim, subscribe, emit: (k: any, h: any) => cb!(k, h), flush: () => { later.splice(0).forEach((f) => f()); log.push('flushed'); } };
}
function newWay(mode: Mode) {
  const a = fakeApp(mode);
  watchRemote({ subscribe: a.subscribe, withAnim: a.withAnim, render: a.render, renderRecipes: a.renderRecipes });
  return a;
}
function oldWay(mode: Mode) {
  const a = fakeApp(mode);
  oldRemote({ store: { onRemoteChange: a.subscribe }, withAnim: a.withAnim, listView: { render: a.render }, recipeView: { renderRecipes: a.renderRecipes } });
  return a;
}

// ---- explicit behaviour (no old code involved) ----
describe('watchRemote', () => {
  it('subscribes once and does nothing until the server sends something', () => {
    const a = newWay('now');
    expect(a.log).toEqual(['subscribe']);
  });
  it('items that arrive as a patch are redrawn through withAnim("list") with the lock on', () => {
    const a = newWay('now'); a.emit('items', 'apply');
    expect(a.log).toEqual(['subscribe', 'anim list lock=true fn=render', 'render']);
  });
  it('items that replace the list are redrawn at once, without animation', () => {
    const a = newWay('now'); a.emit('items', 'replace');
    expect(a.log).toEqual(['subscribe', 'render']);
  });
  it('a recipes patch is animated and then redraws the recipes first, the list second', () => {
    const a = newWay('now'); a.emit('recipes', 'apply');
    expect(a.log).toEqual(['subscribe', 'anim recipes lock=true fn=other', 'renderRecipes', 'render']);
  });
  it('a recipes replacement redraws the recipes first, the list second, without animation', () => {
    const a = newWay('now'); a.emit('recipes', 'replace');
    expect(a.log).toEqual(['subscribe', 'renderRecipes', 'render']);
  });
  it('the history is not drawn anywhere, so nothing happens', () => {
    const a = newWay('now'); a.emit('history', 'apply'); a.emit('history', 'replace');
    expect(a.log).toEqual(['subscribe']);
  });
  it('whatever is not "apply" counts as a replacement', () => {
    const a = newWay('now'); a.emit('items', undefined); a.emit('recipes', 'something');
    expect(a.log).toEqual(['subscribe', 'render', 'renderRecipes', 'render']);
  });
  it('draws nothing by itself when withAnim does not run the function it was given', () => {
    const a = newWay('never'); a.emit('items', 'apply'); a.emit('recipes', 'apply');
    expect(a.log).toEqual(['subscribe', 'anim list lock=true fn=render', 'anim recipes lock=true fn=other']);
  });
  it('every event is handled on its own (two events, two sets of calls)', () => {
    const a = newWay('now'); a.emit('items', 'apply'); a.emit('items', 'apply');
    expect(a.log.filter((l) => l === 'render').length).toBe(2);
  });
});

// ---- random comparison with the old code ----
const COUNT: Record<string, number> = {};
const hit = (k: string) => { COUNT[k] = (COUNT[k] || 0) + 1; };
const KINDS = ['items', 'items', 'recipes', 'recipes', 'history', 'other', undefined];
const HOWS = ['apply', 'apply', 'replace', 'replace', 'weird', undefined];

function scenario(r: () => number) {
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const mode = pick<Mode>(['now', 'now', 'later', 'never']);
  const events = Array.from({ length: 1 + Math.floor(r() * 8) }, () => ({ k: pick(KINDS), h: pick(HOWS), flush: r() < .3 }));
  return { mode, events };
}
function play(app: ReturnType<typeof fakeApp>, sc: ReturnType<typeof scenario>, count: boolean) {
  for (const e of sc.events) {
    if (count) {
      if (e.k === 'items') hit(e.h === 'apply' ? 'items-apply' : 'items-replace');
      else if (e.k === 'recipes') hit(e.h === 'apply' ? 'recipes-apply' : 'recipes-replace');
      else hit('ignored-kind');
      hit('mode-' + sc.mode);
    }
    app.emit(e.k, e.h);
    if (e.flush) app.flush();
  }
  app.flush();
  return app.log;
}

describe('watchRemote vs the old code from app.ts', () => {
  it('does the same calls in the same order in 1500 random scenarios', () => {
    const r = rng(20241204);
    for (let n = 0; n < 1500; n++) {
      const sc = scenario(r);
      const a = play(newWay(sc.mode), sc, true), b = play(oldWay(sc.mode), sc, false);
      expect(a).toEqual(b);
    }
  }, 60000);
  it('reached every branch often enough', () => {
    for (const k of ['items-apply', 'items-replace', 'recipes-apply', 'recipes-replace', 'ignored-kind', 'mode-now', 'mode-later', 'mode-never']) {
      expect(COUNT[k] || 0).toBeGreaterThan(100);
    }
  });
});
