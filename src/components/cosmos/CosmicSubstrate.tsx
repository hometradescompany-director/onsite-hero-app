import {useEffect,useRef,useState} from 'react';
import {substrateFrame} from '../../modules/cosmos/substrate';

/** Canvas beneath the existing map. No input interception, events or authority. */
export function CosmicSubstrate({bodyCount,active=true}:{bodyCount:number;active?:boolean}) {
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const countRef=useRef(bodyCount);countRef.current=bodyCount;
  const [paused,setPaused]=useState(true);
  const [available,setAvailable]=useState(true);
  useEffect(()=>{
    const preference=matchMedia('(prefers-reduced-motion:reduce)');
    const change=()=>setPaused(preference.matches);change();
    preference.addEventListener('change',change);
    return ()=>preference.removeEventListener('change',change);
  },[]);
  useEffect(()=>{
    const canvas=canvasRef.current,host=canvas?.parentElement;
    const context=canvas?.getContext('2d');
    if(!canvas||!host||!context){setAvailable(false);return;}
    let frame=0,last:number|null=null,seconds=30;
    function paint(){
      if(!canvas||!host||!context)return;
      const {width,height}=host.getBoundingClientRect();if(!width||!height)return;
      const dpr=Math.min(devicePixelRatio||1,2);
      if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);}
      context.setTransform(dpr,0,0,dpr,0,0);context.clearRect(0,0,width,height);
      for(const p of substrateFrame({width,height,seconds,bodyCount:countRef.current})){
        context.fillStyle=`hsl(${p.hue} 70% 65% / .28)`;context.beginPath();context.arc(p.x,p.y,1.1,0,Math.PI*2);context.fill();
      }
    }
    function tick(now:number){
      if(!active||paused||document.hidden)return;
      if(last!==null)seconds+=Math.min((now-last)/1000,.1);last=now;paint();frame=requestAnimationFrame(tick);
    }
    function sync(){cancelAnimationFrame(frame);last=null;paint();if(active&&!paused&&!document.hidden)frame=requestAnimationFrame(tick);}
    const resize=new ResizeObserver(sync);resize.observe(host);
    document.addEventListener('visibilitychange',sync);sync();
    return ()=>{cancelAnimationFrame(frame);resize.disconnect();document.removeEventListener('visibilitychange',sync);};
  },[paused,bodyCount,active]);
  return <>
    <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full opacity-60" />
    <button type="button" disabled={!available} aria-pressed={!paused} onPointerDown={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()} onClick={()=>setPaused(value=>!value)} className="absolute right-3 top-3 z-10 rounded-lg border border-border bg-background/90 px-3 py-2 text-xs">
      {!available?'Substrate unavailable':paused?'Animate substrate':'Pause substrate'}
    </button>
  </>;
}
