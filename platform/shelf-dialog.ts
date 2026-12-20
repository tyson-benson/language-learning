import {ChangeDetectorRef, Component, ElementRef, inject, input, signal, type ApplicationRef} from '@angular/core'
import {attachFeature} from './shared/feature.ts'
import {StudioIcon} from './shared/icon.ts'
import type {mount, ShelfPage} from './shelf/shelf.ts'

type ShelfBody = ReturnType<typeof mount>
const tabs = [['hiragana','Hiragana'], ['katakana','Katakana'], ['topics','All topics']] as const
type Tab = typeof tabs[number][0]

export interface ShelfDialogModel {
  opener: HTMLElement
  label: string
  playing: boolean
  bookmark?: string
  close(): void
  navigate(tab: Tab): void
  action(button: HTMLButtonElement): void
  search(value: string): void
  load(host: HTMLElement, ready: (body: ShelfBody) => void, failed: () => void): boolean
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
          {{api.playing ? 'Resume ' : 'Back to '}}{{api.label}}
          @if (api.bookmark) { <small>{{api.bookmark}}</small> }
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

  cancel(event: Event) {
    event.preventDefault()
    this.model().close()
  }
  backdrop(event: Event) {
    if (event.target === this.dialog) this.model().close()
  }
  action(event: Event) {
    const button = event.target instanceof Element && event.target.closest('button[data-fd]')
    if (button instanceof HTMLButtonElement && !button.disabled) this.model().action(button)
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
    if (!api.load(body, content => {
      if (!body.isConnected) return content.destroy()
      this.content = content
      api.refresh()
    },fail)) fail()
  }

  focus(selector: string | undefined, top: number, showRates: boolean) {
    const body = this.dialog.querySelector<HTMLElement>('#fd-body')!
    body.scrollTop = top
    const target = selector && body.querySelector<HTMLElement>(selector)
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
    select(tab: Tab | 'ways') {
      pane.active.set(tab)
      view.changeDetectorRef.detectChanges()
    },
    message: (text: string) => pane.notice.set(text),
    update: (page: ShelfPage) => pane.content?.update(page),
    focus: (selector: string | undefined, top: number, rates: boolean) => pane.focus(selector,top,rates),
    destroy(restore: boolean) {
      dialog.close()
      pane.content?.destroy()
      view.destroy()
      dialog.remove()
      document.documentElement.classList.remove('fd-open')
      if (restore) {
        model.opener?.focus({preventScroll:true})
        window.scrollTo(0,scroll)
      }
    }
  }
}
