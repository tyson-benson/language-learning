import type {Course} from './studio.ts'

// Old view parameters remain valid on incoming bookmarks. New course links
// carry no renderer choice, lesson, topic or track from the previous course.
export function courseLink(catalog: readonly Course[], id: string) {
  if (!catalog.some(course => course.id === id)) throw Error('Unknown course')
  return '?' + new URLSearchParams({course:id})
}
