export type WorldEnvironment = 'cosmic' | 'v1' | 'hub';
export interface WorldShellState {open:boolean;menu:boolean;environment:WorldEnvironment}
export const INITIAL_WORLD_SHELL:WorldShellState={open:false,menu:false,environment:'cosmic'};
export type WorldShellAction={type:'enter'|'exit'|'menu'|'resume'|'escape'}|{type:'choose';environment:WorldEnvironment};
export function transitionWorldShell(state:WorldShellState,action:WorldShellAction):WorldShellState {
  if(action.type==='enter')return {...state,open:true,menu:false};
  if(action.type==='exit')return {...INITIAL_WORLD_SHELL};
  if(!state.open)return state;
  if(action.type==='menu'||action.type==='escape')return {...state,menu:true};
  if(action.type==='resume')return {...state,menu:false};
  if(action.type==='choose'){
    if(!['cosmic','v1','hub'].includes(action.environment))throw new Error('Unknown world environment');
    return {...state,menu:false,environment:action.environment};
  }
  return state;
}
