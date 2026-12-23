import type {ApplicationRef} from '@angular/core'
import {attachFeature} from './feature.ts'
import type {Source} from '../dictionary/contract.ts'
import {WordCard} from './word-card.ts'
import type {ClipHighlights} from './words.ts'

export type Preferences = {colours: 'inspect' | 'always' | 'off'; follow: boolean; english: boolean}
export type Entry = {
  role: string
  label: string
  text: string
  kana: string
  roman: string
  meaning: string
  usage: string
  note: string
}
export type GuideFrame = {
  track: {cues: readonly {translation?: string}[]}
  playing: boolean
  finished: boolean
}

// The course supplies content and audio timing. Angular owns the visible
// controls, transient dictionary state and lifetime of each mounted guide.
export interface GuideAdapter {
  preferences: Preferences
  save(value: Preferences): void
  entry(model: string, slot: number): Entry
  dictionary?: {language: string; account:boolean; save(language:string,entry:import('../dictionary/contract.ts').Encounter):void; source(model: string, slot: number): Source}
  cuts(id: string): readonly (readonly [number, number])[] | undefined
  unavailable(): void
  transport: {
    readonly practice?: boolean
    readonly playing: boolean
    readonly active: boolean
    pause(): void
    resume(): void
    beforeListen?(): void
  }
  sound: {
    play(model: string, slot: number, done: (error: boolean) => void, highlight: (slot: number) => void): void
    stop(): void
    close(): void
  }
}

export function mount(app: ApplicationRef, root: HTMLElement, clips: ClipHighlights | undefined, adapter: GuideAdapter) {
  const card = root.querySelector<HTMLElement>('#wg-card')
  if (!card || !clips) throw Error('Word guide requires an active lesson')
  const target = document.createElement('studio-word-card')
  const view = attachFeature(app, target, WordCard)
  const guide = view.instance
  function close() {
    if (view.hostView.destroyed) return
    view.destroy()
    target.remove()
  }
  try {
    card.replaceChildren(target)
    guide.connect(root,card,clips,adapter)
    view.changeDetectorRef.detectChanges()
    clips.guide.set(guide)
    clips.close = close
    return {
      close,
      update: (state: GuideFrame, changed: boolean) => guide.update(state,changed),
      follow: (id: string) => guide.follow(id),
      stopSound: () => guide.stopSound()
    }
  } catch (error) {
    close()
    throw error
  }
}
