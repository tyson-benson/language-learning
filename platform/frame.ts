import {Component, input, type ApplicationRef, type Type} from '@angular/core'
import {attachFeature} from './shared/feature.ts'
import {StudioIcon} from './shared/icon.ts'
import type {Course} from './studio.ts'

const pages = [
  ['learn', 'Learn'], ['curriculum', 'Curriculum'], ['review', 'Review'], ['progress', 'Progress']
] as const
export type Navigation = {page: typeof pages[number][0]; due: number}
export type Status = {saved: string; notice: string}
export interface FrameActions {
  course: Course & {root: string}
  courseName: string
  go(page: Navigation['page']): void
  reference(topic: 'kana' | 'topics', trigger: HTMLButtonElement): void
  settings(): void
}

@Component({
  selector: 'studio-navigation',
  host: {style:'display:contents'},
  template: `
    @let current = state();
    @for (item of pages; track item[0]) {
      <button (click)="actions().go(item[0])" [attr.data-page]="item[0]" [attr.aria-current]="current.page === item[0] ? 'page' : null">{{item[1]}}@if (item[0] === 'review' && current.due) {<span class="badge">{{current.due}}</span>}</button>
    }
  `
})
class NavigationComponent {
  readonly pages = pages
  readonly actions = input.required<FrameActions>()
  readonly state = input.required<Navigation>()
}

@Component({
  selector: 'header[studioHeader]',
  imports: [NavigationComponent, StudioIcon],
  host: {studioHeader:''},
  template: `
    @let api = actions();
    @let course = api.course;
    <div class="wrap head">
      <button class="brand" id="brand" [attr.aria-label]="course.title + ' · ' + course.languageName + ' home'" (click)="api.go('learn')">
        <img id="mark" width="44" height="44" alt="" [src]="course.root + 'mark.svg'">
        <span id="course-title">{{course.title}} <small>{{course.languageName}}</small></span>
      </button>
      <nav aria-label="Main navigation" id="nav"><studio-navigation [actions]="api" [state]="navigation()" /></nav>
      <div class="fd-access">
        <button #kana type="button" aria-haspopup="dialog" aria-label="Kana charts" (click)="api.reference('kana',kana)"><b lang="ja">あ</b> Kana</button>
        <button #topics type="button" aria-haspopup="dialog" aria-label="Foundations" (click)="api.reference('topics',topics)"><svg studioIcon="book"></svg><span>Foundations</span></button>
      </div>
      <button class="sound" id="sound" aria-haspopup="dialog" aria-label="Audio" (click)="api.settings()"><svg studioIcon="audio"></svg><span>Audio</span></button>
    </div>
  `
})
class Header {
  readonly actions = input.required<FrameActions>()
  readonly navigation = input.required<Navigation>()
}

@Component({
  selector: 'footer[studioFooter]',
  host: {studioFooter:'', class:'wrap'},
  template: `
    <span id="course-name" [lang]="actions().course.language">{{actions().courseName}}</span>
    <span>Learning studio</span>
    <span id="save" role="status" aria-atomic="true">{{saved()}}</span>
  `
})
class Footer {
  readonly actions = input.required<FrameActions>()
  readonly saved = input.required<string>()
}

@Component({
  selector: 'div[studioNotice]',
  host: {studioNotice:'', id:'notice', role:'status', 'aria-atomic':'true', '[hidden]':'!message()'},
  template: '{{message()}}'
})
class Notice {
  readonly message = input.required<string>()
}

// Keep the native landmarks as direct children of body. Build all three off
// screen before replacing the working classic controls, including their listeners.
export function mountFrame(app: ApplicationRef, actions: FrameActions, navigation: Navigation, status: Status) {
  const regions: {original: HTMLElement; host: HTMLElement; destroy(): void}[] = []
  function region<T>(selector: string, component: Type<T>) {
    const original = document.querySelector<HTMLElement>(selector)!
    const host = document.createElement(original.localName)
    const view = attachFeature(app, host, component)
    regions.push({original, host, destroy: () => view.destroy()})
    return view
  }
  function swap(useAngular: boolean) {
    const focused = document.activeElement
    for (const {original, host} of regions) {
      const [from, to] = useAngular ? [original, host] : [host, original]
      if (!from.isConnected) continue
      const button = focused instanceof HTMLButtonElement && from.contains(focused) ? focused : undefined
      from.replaceWith(to)
      if (button) {
        // A keyboard user may already have opened and closed a shortcut
        // while the shell was downloading. Restore its equivalent by identity.
        const match = Array.from(to.querySelectorAll('button')).find(candidate =>
          button.id ? candidate.id === button.id :
          button.dataset['page'] ? candidate.dataset['page'] === button.dataset['page'] :
          candidate.ariaLabel === button.ariaLabel)
        match?.focus({preventScroll:true})
      }
    }
  }
  function destroy() {
    swap(false)
    for (const region of regions) region.destroy()
  }
  try {
    const header = region('body > header', Header)
    const footer = region('body > footer', Footer)
    const notice = region('#notice', Notice)
    header.setInput('actions', actions)
    footer.setInput('actions', actions)
    function navigate(state: Navigation) {
      header.setInput('navigation', state)
      header.changeDetectorRef.detectChanges()
    }
    function report(state: Status) {
      footer.setInput('saved', state.saved)
      notice.setInput('message', state.notice)
      footer.changeDetectorRef.detectChanges()
      notice.changeDetectorRef.detectChanges()
    }
    navigate(navigation)
    report(status)
    swap(true)
    return {navigate, report, destroy}
  } catch (error) {
    destroy()
    throw error
  }
}
