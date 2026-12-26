import type {ApplicationRef} from '@angular/core'
import type {editorial} from './lexicon.ts'
import type {Studio} from '../studio.ts'
import {attachFeature} from '../shared/feature.ts'
import {DictionaryComponent} from './dictionary.ts'

export function mount(app: ApplicationRef, host: HTMLElement, studio: Studio, close: () => void,
    _insights: unknown, _totals: unknown, glossary: typeof editorial) {
  const target = document.createElement('studio-dictionary')
  host.append(target)
  const view = attachFeature(app, target, DictionaryComponent)
  try {
    view.setInput('studio', studio)
    view.setInput('glossary', glossary)
    view.instance.dismiss.subscribe(close)
    view.changeDetectorRef.detectChanges()
    return () => view.destroy()
  } catch (error) {
    view.destroy()
    throw error
  }
}
