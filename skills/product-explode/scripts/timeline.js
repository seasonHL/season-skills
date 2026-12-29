export function plan({axis,offsets,fps=30,gap=Math.round(fps*.1),move=Math.round(fps*.85),hold=Math.round(fps*.08),step=Math.round(fps*.12)}){
 if(!Array.isArray(axis)||axis.length!==3||!axis.every(Number.isFinite)||!Math.hypot(...axis))throw Error('nonzero axis required')
 if(!Array.isArray(offsets)||!offsets.length||!offsets.every(Number.isFinite))throw Error('invalid offsets')
 if(![fps,gap,move,hold,step].every(n=>Number.isInteger(n)&&n>=0)||!fps||!move)throw Error('invalid frame counts')
 const unit=axis.map(n=>n/Math.hypot(...axis)),settled=move+(offsets.length-1)*gap
 const ease=x=>.5-.5*Math.cos(Math.PI*Math.max(0,Math.min(1,x)))
 return {settled,at(seconds){
  if(!Number.isFinite(seconds))throw Error('invalid time')
  const frame=seconds*fps
  return offsets.map((d,i)=>{
   const progress=ease((frame-i*gap)/move)
   return {progress,delta:unit.map(n=>n*d*progress),label:ease((frame-settled-hold-i*step)/Math.max(1,Math.round(.24*fps)))}
  })
 }}
}
