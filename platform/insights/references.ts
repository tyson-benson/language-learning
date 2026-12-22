import type {Milestone} from './milestones.ts'

// List numbers in the Japan Foundation's Can-do for Life in Japan (October
// 2023). Link only where the lesson exercises a closely related task.
const list = 'https://www.jpf.go.jp/e/urawa/e_rsorcs/dl/202310_seikatsu_cando_list_all_en.pdf'
function goal(number: number, page: number, level = 'A1') {
  return {number, level, url:list + '#page=' + page}
}
export function relatedGoal({session, skill}: Milestone) {
  const id = session.id
  if (skill === 'Speaking') {
    if (/^B01-E01-S00[145789]$/.test(id) || id === 'FB01-E01-S001') return goal(102,4)
    if (id === 'B01-E03-S001') return goal(8,1)
    if (id === 'SB01-E01-S001') return goal(311,11)
    if (id === 'LB01-E01-S001') return goal(320,11)
    if (id === 'LB04-E02-S001') return goal(173,6,'A2')
  }
  if (skill === 'Reading') {
    if (id === 'SB01-E01-S001') return goal(369,13)
    if (id === 'I05-E02-S001' || id === 'B01-E03-S001') return goal(2,1)
  }
  if (skill === 'Listening' && id === 'I05-E02-S001') return goal(19,1,'A2')
  return undefined
}
