import type {Course} from './studio.ts'

function requestedView(search: string) {
  const view = new URLSearchParams(search).get('view')
  return view === 'classic' || view === 'dashboard' ? view : null
}

export function useDashboard(search: string, protocol: string) {
  const view = requestedView(search)
  if (view) return view === 'dashboard'
  return protocol === 'https:' || protocol === 'http:' || protocol === 'file:'
}

// Only carry an explicit view choice across courses. Drop lesson and reference IDs.
export function courseLink(catalog: readonly Course[], id: string, search: string) {
  if (!catalog.some(course => course.id === id)) throw Error('Unknown course')
  const params = new URLSearchParams({course:id})
  const view = requestedView(search)
  if (view) params.set('view',view)
  return '?' + params
}
