import {describe,it,expect} from 'vitest';
import {INITIAL_WORLD_SHELL,transitionWorldShell} from './world-shell-state';
describe('Atlas world lifecycle',()=>{
 it('requires Enter before menu or environment navigation',()=>{expect(transitionWorldShell(INITIAL_WORLD_SHELL,{type:'menu'})).toBe(INITIAL_WORLD_SHELL);expect(transitionWorldShell(INITIAL_WORLD_SHELL,{type:'choose',environment:'v1'})).toBe(INITIAL_WORLD_SHELL);});
 it('Escape opens menu, choosing an environment resumes and Exit returns the launcher',()=>{let state=transitionWorldShell(INITIAL_WORLD_SHELL,{type:'enter'});expect(state.open).toBe(true);state=transitionWorldShell(state,{type:'escape'});expect(state.menu).toBe(true);state=transitionWorldShell(state,{type:'choose',environment:'hub'});expect(state.environment).toBe('hub');expect(state.menu).toBe(false);expect(transitionWorldShell(state,{type:'exit'})).toEqual(INITIAL_WORLD_SHELL);});
 it('refuses unknown destinations without creating authority or changing the environment',()=>{const state=transitionWorldShell(INITIAL_WORLD_SHELL,{type:'enter'});expect(()=>transitionWorldShell(state,{type:'choose',environment:'outside' as 'hub'})).toThrow();expect(state.environment).toBe('cosmic');expect('grantsAuthority' in state).toBe(false);});
});
