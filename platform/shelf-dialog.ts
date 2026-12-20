import {ChangeDetectorRef, Component, ElementRef, inject, input, signal, type ApplicationRef} from '@angular/core'
import {attachFeature} from './shared/feature.ts'
import {StudioIcon} from './shared/icon.ts'
import type {mount, ShelfPage} from './shelf/shelf.ts'

type ShelfBody = ReturnType<typeof mount>
const tabs = [['hiragana','Hiragana'], ['katakana','Katakana'], ['topics','All topics']] as const
type Tab = typeof tabs[number][0]

type ShelfAction = {fd: string; id?: string; i?: string; row?: string; match?: string}

export interface ShelfDialogModel {
  opener?: HTMLElement | (() => HTMLElement | undefined)
  host: HTMLElement
  lesson?: string
  podcast: boolean
  label: string
  playing: boolean
  close(): void
  navigate(tab: Tab): void
  action(action: ShelfAction): void
  search(value: string): void
  load(host: HTMLElement, ready: (body: ShelfBody) => void, failed: () => void): void
  refresh(): void
}

// Keep the return control, native Escape handling and status region in the
// root bundle. Only the searchable content is loaded on demand.
@Component({
  selector:'dialog[studioShelfDialog]',
  imports:[StudioIcon],
  host:{
    studioShelfDialog:'', class:'fd-shelf', 'aria-labelledby':'fd-title',
    '(cancel)':'cancel($event)', '(click)':'backdrop($event)'
  },
  template:`
    @let api = model();
    @let comparing = active() === 'ways';
    @let title = comparing ? 'Ways to say it' : 'Foundations';
    <div class="fd-frame">
      <div class="fd-top">
        <div class="between">
          <h2 id="fd-title"><svg [studioIcon]="comparing ? 'talk' : 'book'"></svg> {{title}}</h2>
          <button type="button" data-fd="close" class="fd-x" [attr.aria-label]="'Close ' + title" (click)="api.close()"><svg studioIcon="close"></svg></button>
        </div>
        <div id="fd-tabs" role="group" aria-label="Reference views" [hidden]="comparing">
          @for (tab of tabs; track tab[0]) {
            <button type="button" [attr.data-fd]="tab[0]" [attr.aria-pressed]="tab[0] === active()" (click)="api.navigate(tab[0])">{{tab[1]}}</button>
          }
        </div>
      </div>
      @if (failed()) {
        <div id="fd-body" tabindex="-1">
          <p role="alert" class="gap">The reference could not load. Check your connection and try again.</p>
          <button type="button" class="btn" (click)="download()">Try again</button>
        </div>
      } @else {
        <div id="fd-body" tabindex="-1" (click)="action($event)" (input)="search($event)"></div>
      }
      <div class="fd-foot">
        <div id="fd-message" role="status" [hidden]="!notice()">{{notice()}}</div>
        <button type="button" data-fd="close" id="fd-return" class="btn" (click)="api.close()">
          @if (api.playing) { <svg studioIcon="play"></svg> } @else { <span aria-hidden="true">←</span> }
          {{api.playing ? 'Resume ' : 'Back to '}}{{label}}
          @if (bookmark) { <small>{{bookmark}}</small> }
        </button>
      </div>
    </div>
  `
})
class ShelfDialog {
  readonly model = input.required<ShelfDialogModel>()
  readonly tabs = tabs
  readonly active = signal<Tab | 'ways'>('topics')
  readonly notice = signal('')
  readonly failed = signal(false)
  private readonly dialog = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement
  private readonly changes = inject(ChangeDetectorRef)
  content?: ShelfBody
  label = ''
  bookmark = ''
  private libraryTop = 0
  private previousTop = 0

  // Capture the originating screen once so a paused clock or later navigation
  // cannot change the return label while the shelf is open.
  capture(model: ShelfDialogModel) {
    const host = model.host
    this.label = model.lesson || host.querySelector('.arrival h1, .lessonbar h2, .reader h1')?.textContent || model.label
    if (model.podcast) {
      const chapter = host.querySelector('#pod-index')?.textContent?.split(' of ')[0]
      const elapsed = host.querySelector('#pod-elapsed')?.textContent
      if (chapter && elapsed) this.bookmark = chapter + ' · ' + elapsed
    }
  }

  select(tab: Tab | 'ways') {
    this.previousTop = this.dialog.querySelector('#fd-body')!.scrollTop
    if (this.dialog.querySelector('#fd-search')) this.libraryTop = this.previousTop
    this.active.set(tab)
    this.changes.detectChanges()
  }

  cancel(event: Event) {
    event.preventDefault()
    this.model().close()
  }
  backdrop(event: Event) {
    if (event.target === this.dialog) this.model().close()
  }
  action(event: Event) {
    const button = event.target instanceof Element && event.target.closest('button[data-fd]')
    if (!(button instanceof HTMLButtonElement) || button.disabled) return
    const {fd,id,i,row,match} = button.dataset
    if (fd) this.model().action({fd,id,i,row,match})
  }
  search(event: Event) {
    if (event.target instanceof HTMLInputElement && event.target.id === 'fd-search')
      this.model().search(event.target.value)
  }

  download() {
    const api = this.model()
    this.failed.set(false)
    this.changes.detectChanges()
    const body = this.dialog.querySelector<HTMLElement>('#fd-body')!
    body.focus({preventScroll:true})
    const fail = () => {
      if (!body.isConnected) return
      this.content?.destroy()
      this.content = undefined
      this.failed.set(true)
      this.changes.detectChanges()
      this.dialog.querySelector<HTMLButtonElement>('#fd-body button')?.focus({preventScroll:true})
    }
    api.load(body, content => {
      if (!body.isConnected) return content.destroy()
      this.content = content
      api.refresh()
    },fail)
  }

  focus(action: ShelfAction | undefined, library: boolean, showRates: boolean) {
    const body = this.dialog.querySelector<HTMLElement>('#fd-body')!
    const preserve = action?.fd === 'roman' || action?.fd === 'pair'
    body.scrollTop = library ? this.libraryTop : preserve ? this.previousTop : 0
    const id = action?.id ? `[data-id="${action.id}"]` : ''
    const target = action && body.querySelector<HTMLElement>(`[data-fd="${action.fd}"]${id}`)
    const focusTarget = target || body
    focusTarget.focus({preventScroll:true})
    const rates = showRates && body.querySelector('.fd-rates')
    if (rates && rates.getBoundingClientRect().bottom > body.getBoundingClientRect().bottom)
      body.querySelector('.fd-task .fd-example')?.scrollIntoView({block:'start'})
  }
}

export function mountShelfDialog(app: ApplicationRef, model: ShelfDialogModel) {
  const dialog = document.createElement('dialog')
  const scroll = window.scrollY
  const view = attachFeature(app, dialog, ShelfDialog)
  const pane = view.instance
  try {
    pane.capture(model)
    view.setInput('model', model)
    view.changeDetectorRef.detectChanges()
    document.body.append(dialog)
    dialog.showModal()
    document.documentElement.classList.add('fd-open')
  } catch (error) {
    dialog.remove()
    view.destroy()
    throw error
  }
  return {
    dialog,
    start: () => pane.download(),
    get ready() { return !!pane.content },
    select: (tab: Tab | 'ways') => pane.select(tab),
    revealKana() {
      dialog.querySelector('.fd-kana [aria-pressed=true]')?.scrollIntoView({block:'nearest'})
    },
    highlightMatch(index: number) {
      const word = dialog.querySelectorAll('.fd-word')[index]
      word?.classList.add('fd-match')
      word?.scrollIntoView({block:'nearest'})
    },
    focusGroup(index: number) {
      const group = dialog.querySelector<HTMLElement>(`[data-fd="group"][data-i="${index}"]`)
      group?.focus({preventScroll:true})
      group?.scrollIntoView({block:'nearest'})
    },
    message: (text: string) => pane.notice.set(text),
    update: (page: ShelfPage) => pane.content?.update(page),
    focus: (action: ShelfAction | undefined, library: boolean, rates: boolean) => pane.focus(action,library,rates),
    destroy(restore: boolean) {
      dialog.close()
      pane.content?.destroy()
      view.destroy()
      dialog.remove()
      document.documentElement.classList.remove('fd-open')
      if (restore) {
        const opener = typeof model.opener === 'function' ? model.opener() : model.opener
        const target = opener?.isConnected ? opener : model.host
        target.focus({preventScroll:true})
        window.scrollTo(0,scroll)
      }
    }
  }
}
