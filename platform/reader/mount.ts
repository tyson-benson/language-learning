import type {ApplicationRef} from '@angular/core'
import {attachFeature} from '../shared/feature.ts'
import {ReaderComponent, type ReaderApi} from './reader.ts'

export function mount(app: ApplicationRef, host: HTMLElement, read: () => ReaderApi) {
  const view = attachFeature(app, host, ReaderComponent)
  return {
    refresh() {
      view.setInput('api', read())
      view.changeDetectorRef.detectChanges()
    },
    destroy() { view.destroy() }
  }
}
