// A transport is bound to an authenticated learner and one registered device.
// No request accepts a learner ID. Keep revision (receipt order), content
// revision and generation (deletion boundary) independent.
import {replayLearning, type LearningEvent, type LearningScope, type LegacySummary, type Receipt} from '../learning-events.ts'

type WithoutOwner<T> = T extends unknown ? Omit<T, 'learnerId'> : never
export type WireEvent = WithoutOwner<LearningEvent>
export type Seed = Pick<LegacySummary,'completed'|'cards'|'reviewCount'> & {key:string}
export type Partition = {version:1; language:string; courseId:string; generation:number}
export type Push = Partition & {after:number; events:readonly WireEvent[]; seed?:Seed}
export type Ack = Partition & {receipts:readonly Receipt[]; seedKey?:string}
export type Pull = Partition & {after:number; limit:number}
export type Page = Partition & {after:number; next:number; more:boolean; events:readonly WireEvent[]; seed?:Seed}
export type Transport = {
  readonly learnerId:string
  push(request:Push): Promise<Ack>
  pull(request:Pull): Promise<Page>
}
export type Issue = 'offline' | 'expired' | 'stale' | 'deleted' | 'conflict' | 'invalid'
export class SyncError extends Error {
  readonly issue: Issue
  constructor(issue: Issue) {
    super('Sync failed')
    this.issue = issue
  }
}
export const batchLimit = 64

// A seed is an immutable pre-journal summary. Check both the client and
// server copies, with a registered source device required on upload.
export function checkSeed(seed: Seed, scope: LearningScope, device?: string) {
  try {
    const fields = (value: object, names: string[]) => !Array.isArray(value) &&
      Object.keys(value).length === names.length && names.every(k => Object.hasOwn(value,k))
    const list = (items: readonly unknown[]) => Array.isArray(items) &&
      Object.keys(items).length === items.length && Object.keys(items).every((key,i) => key === String(i))
    const reset = typeof seed.key === 'string' && seed.key.length <= 160 && /^guest:([0-9-]{1,160}):(0|[1-9][0-9]*)$/.exec(seed.key)
    if (!reset || (device !== undefined && reset[1] !== device) || !Number.isSafeInteger(Number(reset[2])) ||
        !fields(seed,['key','completed','cards','reviewCount']) ||
        !list(seed.completed) || !list(seed.cards) ||
        new Set(seed.completed).size !== seed.completed.length ||
        !seed.cards.every(c => fields(c,['sessionId','cardId','stage','dueAt'])) ||
        new Set(seed.cards.map(c => JSON.stringify([c.sessionId,c.cardId]))).size !== seed.cards.length)
      throw new SyncError('invalid')
    replayLearning([], scope, 0, {...seed, ...scope})
  } catch { throw new SyncError('invalid') }
}

export function fingerprint(seed: Seed) {
  return JSON.stringify([seed.key, seed.completed, seed.reviewCount,
    seed.cards.map(c => [c.sessionId, c.cardId, c.stage, c.dueAt])])
}

// All event fields are validated primitives. Field order is immaterial.
export function same(a: WireEvent, b: WireEvent) {
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b, k) && Reflect.get(a,k) === Reflect.get(b,k))
}
