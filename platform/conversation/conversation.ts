import {ChangeDetectorRef, Component, ElementRef, inject, input, output, signal, viewChild} from '@angular/core'
import type {ProgressService, Studio} from '../studio.ts'
import {StudioIcon} from '../shared/icon.ts'
import {answer, coach, help, key, match, resume, serialize, start, type Aid, type Mode, type Run} from './model.ts'
import {bus, lodge, type Reply, type Scene} from './scenes.ts'

type Microphone = NonNullable<ProgressService['conversationMic']>
type Take = Parameters<Parameters<Microphone>[0]>[0]
const empty: Take = {phase:'idle', url:'', message:''}

@Component({
  selector:'studio-conversation',
  standalone:true,
  imports:[StudioIcon],
  templateUrl:'./conversation.html',
  styleUrl:'./conversation.css',
  host:{
    '(window:pagehide)':'stopMedia()',
    '(document:visibilitychange)':'onVisibilityChange()'
  }
})
export class ConversationComponent {
  readonly revision = input<Scene>()
  readonly studio = input.required<Studio>()
  readonly dismiss = output<void>()
  readonly scenes = [bus, lodge]
  readonly runs = new Map<Scene,Run>()
  readonly coach = coach
  readonly take = signal<Take>(empty)
  readonly playing = signal(false)
  readonly missing = signal(false)
  readonly modes = ['choose','type','speak'] as const
  readonly labels = {choose:'Choose', type:'Type', speak:'Speak'}
  private readonly changes = inject(ChangeDetectorRef)
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading')
  private readonly recorded = viewChild<ElementRef<HTMLAudioElement>>('recorded')
  private microphone?: ReturnType<Microphone>
  private player?: HTMLAudioElement
  run?: Run
  temporary = false
  mode: Mode = 'choose'
  draft = ''
  compare = false
  showMeaning = false
  showHint = false

  ngOnInit() {
    const {progress, reader} = this.studio()
    if (!progress.openTool || reader.course.id !== 'ja-aobane') return
    this.microphone = progress.conversationMic?.(state => this.take.set(state))
    const revision = this.revision()
    if (revision) {
      this.mode = 'type'
      this.run = start(revision)
      return
    }
    for (const scene of this.scenes) {
      try {
        this.runs.set(scene, resume(scene, localStorage.getItem(key(reader.course.id, scene))))
      } catch {
        this.temporary = true
        this.runs.set(scene, start(scene))
      }
    }
  }

  private save(run: Run) {
    this.run = run
    if (this.revision()) return
    this.runs.set(run.scene, run)
    try {
      const id = key(this.studio().reader.course.id, run.scene)
      if (run.history.length || run.aids.length) localStorage.setItem(id, serialize(run))
      else localStorage.removeItem(id)
    } catch {
      this.temporary = true
    }
  }

  private focus() {
    this.changes.detectChanges()
    const title = this.heading().nativeElement
    title.focus({preventScroll:true})
    title.scrollIntoView({block:'start'})
  }

  select(run?: Run) {
    this.change(this.revision() ? 'type' : 'choose')
    this.run = run
    this.showHint = this.showMeaning = false
    this.focus()
  }

  restart(run: Run) {
    this.save(start(run.scene))
    this.select(this.run)
  }

  change(mode: Mode) {
    this.stopMedia()
    this.mode = mode
    this.compare = false
    this.draft = ''
  }

  aid(kind: Aid) {
    if (!this.run) return
    this.save(help(this.run, kind))
    if (kind === 'meaning') this.showMeaning = !this.showMeaning
    if (kind === 'hint') this.showHint = !this.showHint
    if (kind === 'compare') this.compare = true
  }

  respond(reply: Reply) {
    if (!this.run) return
    this.save(answer(this.run, reply.id, this.mode))
    this.change(this.mode)
    this.showHint = this.showMeaning = false
    this.focus()
  }

  submit() {
    if (!this.run || !this.draft.trim()) return
    const choice = match(this.run.turn, this.draft)
    if (choice) this.respond(choice)
    else this.aid('compare')
  }

  stopPartner() {
    if (this.player) {
      this.player.onended = this.player.onerror = null
      this.player.pause()
      this.player.removeAttribute('src')
      this.player.load()
      this.player = undefined
    }
    this.playing.set(false)
  }

  async listen(clip: string) {
    if (this.playing()) return this.stopPartner()
    this.recorded()?.nativeElement.pause()
    this.missing.set(false)
    const audio = this.player = new Audio()
    const failed = () => {
      if (this.player !== audio) return
      this.stopPartner()
      this.missing.set(true)
    }
    audio.onerror = failed
    audio.onended = () => { if (this.player === audio) this.stopPartner() }
    this.playing.set(true)
    try {
      const url = this.studio().progress.conversationClip?.(clip)
      if (!url) return failed()
      audio.src = url
      await audio.play()
    } catch {
      failed()
    }
  }

  record() {
    this.stopPartner()
    this.recorded()?.nativeElement.pause()
    if (this.microphone) void this.microphone.toggle()
    else this.take.set({...empty, message:'Say your reply aloud and compare it with the options.'})
  }

  onVisibilityChange() {
    if (document.hidden) this.stopMedia()
  }

  stopMedia() {
    this.stopPartner()
    this.missing.set(false)
    this.recorded()?.nativeElement.pause()
    this.microphone?.clear()
    this.take.set(empty)
  }

  ngOnDestroy() {
    this.stopMedia()
  }
}
