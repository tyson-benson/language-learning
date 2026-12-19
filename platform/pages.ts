import type {CurriculumApi} from './curriculum/model.ts'
import type {PlayerPage} from './player/model.ts'
import type {ProgressApi} from './progress/model.ts'
import type {ReviewApi} from './review/model.ts'

// The player owns navigation. One snapshot per render keeps the active page
// and its controls consistent, including after closing the reference shelf.
export type Page =
  | {name:'idle'}
  | PlayerPage
  | {name:'learn'}
  | {name:'curriculum'; api:CurriculumApi}
  | {name:'review'; api:ReviewApi}
  | {name:'progress'; api:ProgressApi}
