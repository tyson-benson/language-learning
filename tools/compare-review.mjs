// Offline shadow replay only. Source equations, parameters and policy choices
// are documented in docs/review-scheduling.md. No service or learner data needed.
import Learning from '../web/shared/platform.js'
import {project} from '../platform/sync/projection.ts'

export const current = 'aobane-v1'
export const trial = 'fsrs-7-2026-12'
const day = 86_400_000
const bound = (value, min, max) => Math.min(max,Math.max(min,value))
const w = [0.1104,2.2395,3.9221,11.7841,6.1686,0.6457,3.6807,1.9795,0,1.3826,0.7024,
  0.5999,0.8146,0.6398,1,1.3207,0.6707,3.8668,0.4416,0.0934,1.8631,0.6162,1.0869,
  0.1567,0.0801,0.2421,0.9464,0.1433,0.7145,0,0.5667,0.3734,0.5333,0.3048]
const initialDifficulty = rating => w[4] - Math.exp(w[5]*(rating-1)) + 1

export function retrievability({long,short,difficulty}, days) {
  const sd = bound(w[23]*short**(w[33]-0.3),0.01,0.95)
  const ld = bound(w[24],0.01,0.95)
  const recent = (1 + Math.expm1(Math.min(60,-Math.log(w[25])/sd))*days/short)**(-sd)
  const sustained = (1 + (w[26]**(-1/ld)-1)*days/long*Math.exp((w[32]-0.3)*(difficulty-5)))**(-ld)
  const a = w[27]*short**(-w[29])
  const b = w[28]*long**w[30]*Math.exp((w[31]-0.5)*(difficulty-5))
  return {recent, recall: 0.00001 + 0.99998*(a*recent + b*sustained)/(a+b)}
}

export function update(prior, grade, at) {
  const rating = grade + 1 // Again, Hard, Good. This app has no Easy button.
  if (!prior) return {at, long:w[grade], short:0.8*w[grade], difficulty:bound(initialDifficulty(rating),1,10)}
  const {recent,recall} = retrievability(prior,(at-prior.at)/day)
  const stability = (s,p,i) => {
    const lapse = w[i+3]*((s+1)**w[i+4]-1)*Math.exp((1-p)*w[i+5])
    const growth = Math.exp(w[i]-1.5)*(11-prior.difficulty)*s**(-w[i+1])*
      Math.expm1((1-p)*w[i+2])*(rating===2 ? w[i+6] : 1)
    return bound(rating===1 ? Math.min(s,lapse) : s*(1+growth),0.001,36500)
  }
  const change = -w[6]*(rating-3)*(10-prior.difficulty)/9*(rating===1 ? recall+0.1 : 1)
  const difficulty = bound(0.01*initialDifficulty(4)+0.99*(prior.difficulty+change),1,10)
  const long = stability(prior.long,recall,7)
  const short = stability(prior.short,recent,15)
  return {at, long, short:rating===1 ? Math.min(short,0.8*long) : short, difficulty}
}

function interval(memory, target) {
  // Longest whole-day gap meeting target, subject to a one-day minimum.
  let low = 1, high = 36500
  while (low < high) {
    const mid = Math.ceil((low+high)/2)
    if (retrievability(memory,mid).recall >= target) low = mid
    else high = mid - 1
  }
  return low
}

export function replay({events,baseline,now}, version = current, target = 0.9) {
  if (version !== current && version !== trial) throw Error('Unknown scheduler')
  if (!(target > 0 && target < 1)) throw Error('Invalid retention target')
  const {history,cards} = project(events.filter(e=>e.occurredAt<=now),baseline,now,Learning.nextReview,baseline)
  const byCard = new Map()
  for (const event of history) {
    if (event.type !== 'review') continue
    const key = JSON.stringify([event.sessionId,event.cardId])
    const before = byCard.get(key)
    byCard.set(key, {count:(before?.count ?? 0)+1, lapse:event.grade===0,
      memory:update(before?.memory,event.grade,event.occurredAt)})
  }
  const schedule = []
  for (const [key,card] of cards) {
    const item = byCard.get(key)
    const sparse = !item || item.count < 3
    const lapse = item?.lapse ?? false
    const change = version === trial && !sparse && !lapse
    const dueAt = change ? item.memory.at + day*interval(item.memory,target) : card.dueAt
    const predicted = sparse || lapse ? null : retrievability(item.memory,(dueAt-item.memory.at)/day).recall
    schedule.push({...card, dueAt, sparse, lapse, predicted})
  }
  // Keep the original v1 decisions for audit and rollback alongside shadow output.
  return {version, target:version===trial ? target : null, baseline, history, schedule}
}

export function fixture() {
  const now = Date.UTC(2026,11,23)
  const scope = {learnerId:'synthetic',language:'ja',courseId:'ja-aobane'}
  const sessionId = 'fixed'
  const baseline = {...scope,completed:[],reviewCount:9,cards:[{sessionId,cardId:'legacy',stage:3,dueAt:now+12*day}]}
  const events = []
  const patterns = [[2,2,2,2,2],[2,2,1,2,2],[2,1,0,1,2],[2,2,2,0,2],[2,2,2,2,1],[2,2,1,2,0],[1,2]]
  for (let n=0; n<70; n++) {
    let stage = 0
    const pattern = patterns[n%patterns.length]
    for (const [i,grade] of pattern.entries()) {
      const occurredAt = now - (Math.floor(n/7) + [0,1,5,12,16][pattern.length-1-i])*day
      const decision = Learning.nextReview(stage,grade,occurredAt)
      stage = decision.stage
      const sequence = events.length+1
      events.push({...scope,sessionId,cardId:'card-'+n,occurredAt,sequence,eventId:'e'+sequence,
        version:1,revision:'test',type:'review',deviceId:'offline',grade,stage,dueAt:decision.at})
    }
  }
  return {events,baseline,now}
}

export function compare(source = fixture()) {
  return [[current],[trial,0.90],[trial,0.95]].map(args => {
    const {version,target,schedule} = replay(source,...args)
    const daily = Array(30).fill(0)
    const recall = []
    let lapses = 0, sparse = 0
    for (const card of schedule) {
      const bucket = Math.max(0,Math.floor((card.dueAt-source.now)/day))
      if (bucket < daily.length) daily[bucket]++
      if (card.predicted !== null) recall.push(card.predicted)
      if (card.lapse) lapses++
      if (card.sparse) sparse++
    }
    const due = daily.reduce((a,b)=>a+b,0)
    return {version,target,sparse,lapses,due,daily,peak:Math.max(...daily),mean:due/daily.length,
      predicted:recall.length ? recall.reduce((a,b)=>a+b,0)/recall.length : null}
  })
}

if (import.meta.main) process.stdout.write(JSON.stringify(compare(),null,2)+'\n')
