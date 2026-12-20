import {Component, input, signal} from '@angular/core'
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
  trackChanged(): void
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

// One root for the whole visit. The course attaches after its guest store is
// ready. Keep the landmarks and dialog stable while lazy views come and go.
@Component({
  selector:'body',
  imports:[Header, Footer, Notice],
  host:{'(window:hashchange)':'actions()?.trackChanged()'},
  template:`
    @if (actions(); as api) {
      <header studioHeader [actions]="api" [navigation]="navigation()"></header>
    }
    <main class="wrap" id="app" tabindex="-1" aria-busy="true"></main>
    @if (actions(); as api) {
      <footer studioFooter [actions]="api" [saved]="status().saved"></footer>
      <div studioNotice [message]="status().notice"></div>
    }
    <dialog id="modal" aria-label="Audio settings"></dialog>
  `
})
export class StudioRoot {
  readonly actions = signal<FrameActions | undefined>(undefined)
  readonly navigation = signal<Navigation>({page:'learn',due:0})
  readonly status = signal<Status>({saved:'',notice:''})
}
