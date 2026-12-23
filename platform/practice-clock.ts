import type {LearningEvent} from './learning-events.ts'

type Interaction = Pick<LearningEvent, 'type' | 'sessionId'>
type Interval = Extract<LearningEvent,{type:'active'}>
export type Measure = (batch: readonly Interaction[]) =>
  Pick<Interval, 'type' | 'sessionId' | 'durationMs'> | undefined

// An answer can advance the turn in the same save. Count the interval once,
// tied to the exercise, and never infer time spent before the first answer.
export function practiceClock() {
  let prior: {sessionId:string; at:number} | undefined
  function reset() { prior = undefined }
  function sample(batch: readonly Interaction[], at: number) {
    const sessionId = batch.find(item =>
      item.type==='attempt' || item.type==='help' || item.type==='practice')?.sessionId
    if (!sessionId || sessionId==='reference' || !Number.isFinite(at) ||
      batch.some(item=>item.sessionId!==sessionId || item.type==='checkpoint' || item.type==='review')) {
      reset()
      return
    }
    const elapsed = prior?.sessionId===sessionId ? at-prior.at : 0
    prior = batch.some(item=>item.type==='complete') ? undefined : {sessionId,at}
    if (elapsed<1 || elapsed>60_000) return
    return {type:'active' as const,sessionId,durationMs:Math.floor(elapsed)}
  }
  return {sample,reset}
}

// Attach in the active player document, including the signed-in frame. A genuine button activation
// (including keyboard activation) must synchronously produce lesson evidence.
// An intervening click such as replaying audio breaks the interval.
export function observePractice() {
  if (typeof document==='undefined') return
  const clock = practiceClock()
  const lifetime = new AbortController()
  const {signal} = lifetime
  let click: MouseEvent | undefined
  function reset() {
    click = undefined
    clock.reset()
  }
  window.addEventListener('click',event=>{
    if (click) reset()
    if (event.isTrusted && !document.hidden && document.hasFocus() &&
        event.target instanceof Element && event.target.closest('studio-practice button')) click = event
    else reset()
  },{capture:true,signal})
  window.addEventListener('click',event=>{ if (click===event) reset() },{signal})
  document.addEventListener('visibilitychange',reset,{signal})
  for (const event of ['blur','pagehide','popstate','hashchange']) window.addEventListener(event,reset,{signal})
  const measure: Measure = batch=>{
    if (!click?.eventPhase) return
    click = undefined
    return clock.sample(batch,performance.now())
  }
  return {reset,measure,close() { reset(); lifetime.abort() }}
}
