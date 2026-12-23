import {Component, computed, input, signal, type ApplicationRef} from '@angular/core'
import {attachFeature} from '../shared/feature.ts'
import type {Studio} from '../studio.ts'
import type {AobaneController} from '../aobane/adapter.ts'
import {cards, castIndex, normalise, type Credits, type Sheet, type Look} from './model.ts'

declare const AOBANE_CAST_PROFILES: Sheet[]
declare const AOBANE_CAST_APPEARANCES: Credits

type Section = 'sessions' | 'reading' | 'plans'
type Context = {studio:Studio; controller:AobaneController; dialog:HTMLDialogElement}

@Component({
  selector:'studio-portrait',
  template:`
    @let p = look();
    @let crop = frame();
    <span class="portrait" [style.aspect-ratio]="crop.ratio" [style.width.%]="crop.width">
      @if (failed()!==src()) {
        <img loading="lazy" decoding="async" [alt]="full() ? p.name + ' · ' + p.role : ''" [src]="src()"
          [style.width.%]="crop.imageWidth" [style.left.%]="crop.left" (error)="failed.set(src())">
      } @else {
        <span aria-hidden="true" lang="ja">{{p.kana}}</span>
      }
    </span>`,
  styles:`
    :host{display:block;min-width:0}
    .portrait{margin-inline:auto;display:grid;place-items:center;position:relative;overflow:hidden;border-radius:9px;background:#f3eadc;
      text-align:center;color:#725c43;font:700 18px Georgia,serif}
    img{position:absolute;top:0;height:auto;max-width:none}
  `
})
class Portrait {
  readonly look = input.required<Look>()
  readonly src = input.required<string>()
  readonly full = input(false)
  readonly failed = signal('')
  readonly frame = computed(()=>{
    const {sheet,id,col,count} = this.look()
    const full = this.full()
    // Frames are measured on the 1536 × 1024 reference sheets. The hosts'
    // inset profiles start just below y=650. Keep them in the full view only.
    const panel = 1536/count
    let x = panel*col, width = panel
    if (sheet==='hosts' && !full) {
      width = 520
      x = id==='ellie' ? 236 : 892
    } else if (sheet==='love' && id==='ren') {
      // The second divider is at x=992, before an equal split would end.
      x = 512
      width = 478
    }
    return {
      imageWidth:100*1536/width, left:-100*x/width,
      // Preserve the same height for both of Ren's full portraits.
      width:full ? 100*width/panel : 100,
      ratio:full ? width/1024 : 0.8
    }
  })
}

@Component({
  selector:'studio-cast',
  imports:[Portrait],
  templateUrl:'./cast.html',
  styleUrl:'./cast.css'
})
class Cast {
  readonly api = input.required<Context>()
  readonly index = computed(() => {
    const {studio,controller} = this.api()
    const all = studio.reader.tracks.flatMap(t => studio.reader.sessions(t.id))
    return castIndex(AOBANE_CAST_PROFILES,AOBANE_CAST_APPEARANCES,controller.content,new Map(all.map(s=>[s.id,s])))
  })
  readonly query = signal('')
  readonly track = signal('')
  readonly available = signal(false)
  readonly list = computed(()=>cards(this.index().people,this.track(),this.query(),this.available()))
  readonly position = signal(-1)
  readonly current = computed(()=>this.list()[this.position()])
  readonly section = signal<Section>('sessions')
  readonly scope = signal('')
  readonly tracks = computed(()=>this.index().tracks.filter(t=>this.current()?.person.stories.some(s=>s.track===t.id)))
  readonly stories = computed(()=>this.current()?.person.stories.filter(s=>!this.scope() || this.scope()===s.track) ?? [])
  readonly filter = signal('')
  readonly results = computed(()=>{
    const term = normalise(this.filter())
    if (!term) return this.stories()
    const matches = (text:string)=>normalise(text).includes(term)
    return this.stories().flatMap(s=>{
      if (this.section()==='reading' ? s.chapter===undefined : !s.episodes.length && !s.overview) return []
      if (matches([s.level,s.id,s.title].join(' '))) return [s]
      if (this.section()==='plans') {
        const episodes = s.episodes.filter(ep=>matches(ep.id+' '+ep.title))
        if (episodes.length) return [{...s,overview:false,episodes}]
      }
      return []
    })
  })
  showSection(section:Section) {
    this.section.set(section)
    this.filter.set('')
  }
  readonly counts = computed(()=>this.stories().reduce((n,s)=>({
    sessions:n.sessions+s.sessions.length,reading:n.reading+Number(s.chapter!==undefined),
    plans:n.plans+s.episodes.length+Number(s.overview)
  }),{sessions:0,reading:0,plans:0}))
  private offset = 0

  art(p:Look) {
    const {controller} = this.api()
    return controller.mediaURL(controller.course.root+'cast/'+p.sheet+'.webp')
  }
  clear() {
    this.track.set('')
    this.query.set('')
    this.available.set(false)
  }
  selectTrack(id:string) {
    this.scope.set(id)
    const counts = this.counts()
    this.showSection(counts.sessions ? 'sessions' : counts.reading ? 'reading' : 'plans')
  }
  show(index:number) {
    const {dialog} = this.api()
    if (!this.current()) this.offset = dialog.scrollTop
    this.position.set((index+this.list().length)%this.list().length)
    this.selectTrack(this.track())
    dialog.scrollTop = 0
    requestAnimationFrame(()=>dialog.querySelector<HTMLElement>('.who')?.focus({preventScroll:true}))
  }
  back() {
    const {dialog} = this.api()
    const index = this.position()
    this.position.set(-1)
    requestAnimationFrame(()=>{
      dialog.scrollTop = this.offset
      dialog.querySelectorAll<HTMLButtonElement>('.tile')[index]?.focus()
    })
  }
  listen(id:string) { this.close(); this.api().studio.media.play(id) }
  practise(id:string) { this.close(); this.api().studio.practice(id) }
  read(index:number) { this.close(); this.api().controller.openChapter(index) }
  outline(module:string, episode?:string) { this.close(); this.api().controller.openOutline(module,episode) }
  close() { this.api().dialog.close() }
}

export function mount(app:ApplicationRef, dialog:HTMLDialogElement, studio:Studio, controller:AobaneController) {
  const host = document.createElement('studio-cast')
  dialog.replaceChildren(host)
  const view = attachFeature(app,host,Cast)
  view.setInput('api',{studio,controller,dialog})
  view.changeDetectorRef.detectChanges()
  host.querySelector('button')?.focus()
  return () => view.destroy()
}
