/** Sine-field geometry supplied by Jarrod Cobb, 2026-10-07.
 * Decorative points have no event identity or causal standing. */
export function substrateFrame({width,height,seconds,bodyCount}:{width:number;height:number;seconds:number;bodyCount:number}) {
  for(const value of [width,height,seconds,bodyCount])if(!Number.isFinite(value)||value<0)throw new Error('Invalid substrate coordinate');
  const radius=Math.min(width,height)*(.24+.20*Math.min(1,Math.log1p(bodyCount)/Math.log(21)));
  const phase=(seconds*.0003)%(2*Math.PI);
  const modulation=Math.sin(phase)*2*Math.PI;
  return Array.from({length:400},(_,i)=>{
    const r=radius*Math.sin(i*modulation);
    return {x:width/2+Math.sin(i)*r,y:height/2+Math.cos(i)*r,hue:(i+12)%360};
  });
}
