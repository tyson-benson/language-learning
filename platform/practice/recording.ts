import {Component, inject, Injectable, signal} from '@angular/core'
import {PracticeIcon} from './shared.ts'

interface Take {
  phase: 'idle' | 'requesting' | 'recording' | 'stopping'
  url: string
  message: string
}

// The control and player are siblings. Scope their state to the current
// exercise so neither a previous take nor its messages survive navigation.
@Injectable()
export class RecordingState {
  readonly take = signal<Take>({phase:'idle', url:'', message:''})
  readonly update = (take: Take) => this.take.set(take)
}

@Component({
  selector:'button[studioRecord]',
  imports:[PracticeIcon],
  host:{
    '[disabled]':"take().phase === 'requesting' || take().phase === 'stopping'",
    'aria-live':'polite'
  },
  template:`
    @let current = take();
    @switch (current.phase) {
      @case ('requesting') { Waiting for microphone… }
      @case ('recording') { Stop recording }
      @case ('stopping') { Finishing recording… }
      @default { <svg practiceIcon="mic"></svg> {{current.url ? 'Record again' : 'Record myself'}} }
    }
  `
})
export class RecordButton {
  readonly take = inject(RecordingState).take
}

@Component({
  selector:'div[studioClip]',
  template:`
    @let current = take();
    @if (current.url) {
      <audio controls aria-label="Your recording" [src]="current.url" [hidden]="current.phase !== 'idle'"></audio>
    }
    @if (current.message) { <p class="gap" role="status">{{current.message}}</p> }
  `
})
export class RecordingClip {
  readonly take = inject(RecordingState).take
}
