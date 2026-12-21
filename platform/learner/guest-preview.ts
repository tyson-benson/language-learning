import {inspectProgress, InvalidProgress, type RecoveryContext} from '../aobane/recovery.ts'
import type {WrappedStore} from '../guest-store.ts'

type Source = RecoveryContext & {store: Pick<WrappedStore, 'recovery' | 'health'>}
type Counts = Pick<Awaited<ReturnType<typeof inspectProgress>>, 'completed' | 'cards' | 'reviews' | 'bookmarks'>
type Lesson = {id:string; title:string}
export type GuestPreview = {status: 'ready'; counts: Counts; lesson?:Lesson} | {status: 'empty' | 'conflict' | 'unavailable'}

// Use the verifier for the active course. Never return a restore action, raw
// snapshot, unknown content ID or identifier from the guest journal.
export async function previewGuest(context: Source, session: AbortSignal,
                                   track?: {id:string; lessons:readonly Lesson[]}): Promise<GuestPreview | undefined> {
  if (session.aborted) return
  try {
    const {current, local, mirror, damaged} = await context.store.recovery()
    if (session.aborted) return
    // A conflict can include a readable current copy. Only Restore progress
    // lets the learner decide which copy to keep.
    if (local || mirror || damaged) return {status:'conflict'}
    if (!current) return {status:'empty'}

    const {completed, cards, reviews, bookmarks, unknown} = await inspectProgress(current, {
      ...context,
      loadSession(id) {
        session.throwIfAborted()
        return context.loadSession(id)
      }
    })
    if (session.aborted) return
    // Loading a lesson can yield to a save from another browser tab.
    const health = context.store.health
    if (health === 'conflict' || health === 'invalid') return {status:'conflict'}
    if (unknown.length || (health !== 'mirrored' && health !== 'local-only')) return {status:'unavailable'}
    // Only expose an authored lesson in the selected track after checking the
    // same guest snapshot that produced the counts. Never forward a raw ID.
    const counts = {completed, cards, reviews, bookmarks}
    const last = (current as {lastSession?: Record<string,string>}).lastSession
    const lesson = track && track.lessons.find(item => item.id === last?.[track.id])
    return lesson ? {status:'ready', counts, lesson:{id:lesson.id, title:lesson.title}} : {status:'ready', counts}
  } catch (error) {
    if (session.aborted) return
    return {status:error instanceof InvalidProgress ? 'conflict' : 'unavailable'}
  }
}
