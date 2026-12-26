import {Component, input, output, type ApplicationRef} from '@angular/core'
import type {Studio, StudyTool} from './studio.ts'
import {attachFeature} from './shared/feature.ts'
import {DailyPlanComponent} from './plan/plan.ts'
import {ConversationComponent} from './conversation/conversation.ts'
import {editorial} from './dictionary/lexicon.ts'
import {studyTotals} from './insights/totals.ts'
import {studyInsights} from './insights/model.ts'
type Details = typeof import('./insights/insights.ts').mount | typeof import('./dictionary/mount.ts').mount

@Component({
  selector:'studio-tools',
  imports:[DailyPlanComponent, ConversationComponent],
  styles:[`
    :host{display:block;padding:0 clamp(16px,4vw,28px) 24px;overflow-wrap:anywhere}
    .heading{display:flex;align-items:center;justify-content:space-between;gap:12px;position:sticky;top:0;
      padding:16px 0 12px;margin-bottom:16px;border-bottom:1px solid var(--line);background:white;z-index:3}
    h2{font-size:clamp(24px,4vw,32px)}
    .link{min-height:44px;min-width:48px}
    .label{font-size:11px;line-height:1.4;margin-bottom:4px}
  `],
  template:`
    <div class="heading">
      <div><div class="label">{{studio().reader.course.languageName}} · {{studio().progress.accountKey || studio().sync.status() === 'account' ? 'Account' : 'Guest'}}</div><h2>{{title()}}</h2></div>
      <button class="link" (click)="dismiss.emit()">Close</button>
    </div>
    @switch (tool()) {
      @case ('plan') { <studio-plan [studio]="studio()" (dismiss)="dismiss.emit()" /> }
      @case ('conversation') {
        @if (!studio().progress.accountKey && studio().sync.status() !== 'account') {
          <studio-conversation [studio]="studio()" (dismiss)="dismiss.emit()" />
        }
      }
    }
  `
})
class StudyTools {
  readonly studio = input.required<Studio>()
  readonly tool = input.required<StudyTool>()
  readonly title = input.required<string>()
  readonly dismiss = output<void>()
}

export function mount(app: ApplicationRef, dialog: HTMLDialogElement, studio: Studio, tool: StudyTool, title: string,
    details?: Details) {
  const host = document.createElement('studio-tools')
  dialog.replaceChildren(host)
  const view = attachFeature(app, host, StudyTools)
  try {
    view.setInput('tool', tool)
    view.setInput('title', title)
    view.setInput('studio', studio)
    view.instance.dismiss.subscribe(() => dialog.close())
    view.changeDetectorRef.detectChanges()
    // The plan already uses this projection. Share it with the optional report
    // without moving either feature into the dashboard's initial bundle.
    // Pass the Japanese glossary to My words without adding it to the shared dashboard.
    const detach = details?.(app,host,studio,() => dialog.close(),studyInsights,studyTotals,editorial)
    host.querySelector('button')?.focus()
    return () => { detach?.(); view.destroy() }
  } catch (error) {
    view.destroy()
    throw error
  }
}
