import {useEffect,useReducer,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {CosmosConsole} from '../../modules/cosmos/components/CosmosConsole';
import {INITIAL_WORLD_SHELL,transitionWorldShell} from '../../modules/cosmos/world-shell-state';

export function AtlasWorldLauncher({onSelectEntity}:{onSelectEntity?:(selection:{kind:string;id:string;label:string})=>void}) {
  const [state,dispatch]=useReducer(transitionWorldShell,INITIAL_WORLD_SHELL);
  const [status,setStatus]=useState('');
  const ownsFullscreen=useRef(false),worldOpen=useRef(false);
  const enterRef=useRef<HTMLButtonElement>(null),rootRef=useRef<HTMLDivElement>(null),menuRef=useRef<HTMLElement>(null);
  const choose=(environment:'cosmic'|'v1'|'hub')=>dispatch({type:'choose',environment});
  function fullscreen(){
    if(!document.documentElement.requestFullscreen){setStatus('Browser fullscreen is unavailable. The world still fills the viewport.');return;}
    if(document.fullscreenElement)return;
    document.documentElement.requestFullscreen().then(()=>{ownsFullscreen.current=true;setStatus('');if(!worldOpen.current){ownsFullscreen.current=false;void document.exitFullscreen().catch(()=>{});}}).catch(()=>setStatus('Browser fullscreen was declined. The world still fills the viewport.'));
  }
  function exit(){worldOpen.current=false;dispatch({type:'exit'});}
  useEffect(()=>{
    if(!state.open)return;
    worldOpen.current=true;
    const previous=document.body.style.overflow;document.body.style.overflow='hidden';
    const change=()=>{if(!document.fullscreenElement){ownsFullscreen.current=false;dispatch({type:'menu'});}};
    document.addEventListener('fullscreenchange',change);
    rootRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    return ()=>{worldOpen.current=false;if(ownsFullscreen.current&&document.fullscreenElement){ownsFullscreen.current=false;void document.exitFullscreen().catch(()=>{});}document.body.style.overflow=previous;document.removeEventListener('fullscreenchange',change);enterRef.current?.focus();};
  },[state.open]);
  useEffect(()=>{if(!state.open)return;const host=state.menu?menuRef.current:rootRef.current;host?.querySelector<HTMLButtonElement>('button')?.focus();},[state.open,state.menu,state.environment]);
  const world=state.open&&createPortal(
    <div ref={rootRef} role="dialog" aria-modal="true" aria-label="Atlas world" className="fixed inset-0 z-[200] flex h-[100dvh] w-screen flex-col bg-background text-foreground" onKeyDown={event=>{
      const nested=event.target instanceof Element?event.target.closest('[role=dialog]'):null;
      if(event.defaultPrevented||(nested&&nested!==rootRef.current))return;
      if(event.key==='Escape'){event.preventDefault();dispatch({type:'escape'});}
      if(event.key==='Tab'){
        const container=state.menu?menuRef.current:rootRef.current;
        const elements=[...(container?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input,select,[tabindex="0"]')??[])].filter(element=>element.getClientRects().length);
        const first=elements[0],last=elements.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
      }
    }}>
      <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-border px-4 py-2 text-xs"><strong className="tracking-[.2em]">ATLAS / {state.environment.toUpperCase()}</strong><button onClick={()=>dispatch({type:'menu'})} className="ml-auto rounded border border-border px-3 py-2">Menu</button><button onClick={fullscreen} className="rounded border border-border px-3 py-2">Fullscreen</button><button onClick={exit} className="rounded border border-border px-3 py-2">Exit Atlas</button></header>
      {status&&<p role="status" className="shrink-0 px-4 py-1 text-xs text-muted-foreground">{status}</p>}
      <div className="min-h-0 flex-1" style={{display:state.environment==='cosmic'?'block':'none'}}><CosmosConsole immersive active={state.environment==='cosmic'&&!state.menu} onSelectEntity={onSelectEntity}/></div>
      {state.environment==='v1'&&<section className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-auto p-8 text-center"><p className="text-xs tracking-[.3em]">V1 / BOUNDED WORLD</p><h1 className="text-4xl">Hello world.<br/>Welcome to the shit show.</h1><p className="max-w-lg text-sm text-muted-foreground">The private world destination and admission path are not connected. Entering this menu view creates no world session. The public local rehearsal remains separate.</p><button onClick={()=>dispatch({type:'menu'})} className="rounded border border-border px-4 py-3">Choose another environment</button></section>}
      {state.environment==='hub'&&<section className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 overflow-auto p-8"><p className="text-xs tracking-[.3em]">ATLAS / ENVIRONMENT HUB</p><h1 className="text-center text-4xl font-semibold">One home. Many worlds.</h1><div className="grid w-full max-w-3xl gap-4 sm:grid-cols-3"><button onClick={()=>choose('cosmic')} className="rounded-2xl border border-border p-8 text-left">Cosmic World<br/><small>Explore the architecture</small></button><button onClick={()=>choose('v1')} className="rounded-2xl border border-border p-8 text-left">V1<br/><small>Destination not connected</small></button><a href="https://github.com/hometradescompany-director/Hub-Tech-Codex" target="_blank" rel="noopener noreferrer" className="rounded-2xl border border-border p-8">Hub Tech Codex<br/><small>Public source and discovery</small></a></div></section>}
      {state.menu&&<section ref={menuRef} aria-label="Environment menu" className="absolute inset-0 z-[70] flex flex-col items-center justify-center gap-5 overflow-auto bg-background/95 p-6"><p className="text-xs tracking-[.35em] text-muted-foreground">ATLAS / WORLDS</p><h1 className="text-center text-4xl font-semibold">Choose your environment.</h1><div className="grid w-full max-w-3xl gap-3 sm:grid-cols-3">{(['cosmic','v1','hub'] as const).map(environment=><button key={environment} onClick={()=>choose(environment)} className="rounded-2xl border border-border p-8 text-left"><strong>{environment==='cosmic'?'Cosmic World':environment==='v1'?'V1':'Environment Hub'}</strong><p className="mt-3 text-xs text-muted-foreground">{environment==='cosmic'?'Architectural projection':environment==='v1'?'World connection pending':'A home for the worlds'}</p></button>)}</div><div className="flex gap-3"><button onClick={()=>dispatch({type:'resume'})} className="rounded border border-border px-5 py-3">Resume</button><button onClick={exit} className="rounded border border-border px-5 py-3">Exit Atlas</button></div></section>}
    </div>,document.body);
  return <><section className="mx-4 my-6 rounded-3xl border border-border bg-background p-8 text-center"><p className="text-xs tracking-[.3em] text-muted-foreground">ATLAS / COSMIC WORLD</p><h1 className="my-4 text-3xl font-semibold">Enter the architecture.</h1><button ref={enterRef} onClick={()=>{worldOpen.current=true;dispatch({type:'enter'});fullscreen();}} className="rounded-xl bg-primary px-8 py-4 font-semibold text-primary-foreground">Enter Atlas</button><p className="mt-4 text-xs text-muted-foreground">A full-viewport world. Menu switches environments; Exit returns here.</p></section>{world}</>;
}
