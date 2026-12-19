import {Component, input} from '@angular/core'
import {paths} from '../shared/icon.ts'

export type TopicLink = {id:string; title:string}
export type Word = {index:number; jp:string; reading:string; roman:string; meaning:string; saved:boolean}

const marks = {
  ...paths,
  check:'m4 12 5 5L20 6',
  plus:'M6 12h12M12 6v12'
}

@Component({
  selector:'svg[shelfIcon]',
  host:{
    viewBox:'0 0 24 24', 'aria-hidden':'true', fill:'none', stroke:'currentColor',
    'stroke-width':'1.8', 'stroke-linecap':'round', 'stroke-linejoin':'round'
  },
  template:'<svg:path [attr.d]="marks[shelfIcon()]" />'
})
export class ShelfIcon {
  readonly marks = marks
  readonly shelfIcon = input.required<keyof typeof marks>()
}

@Component({
  selector:'div[shelfLinks]',
  imports:[ShelfIcon],
  template:`
    @if (label()) {
      <button class="fd-label" type="button" data-fd="topics" aria-haspopup="dialog"><svg shelfIcon="book"></svg> Foundations</button>
    }
    @for (link of shelfLinks(); track link.id) {
      <button type="button" data-fd="related" [attr.data-id]="link.id" aria-haspopup="dialog">{{link.title}}<svg shelfIcon="chev"></svg></button>
    }
  `
})
export class ShelfLinks {
  readonly shelfLinks = input.required<readonly TopicLink[]>()
  readonly label = input(true)
}

@Component({
  selector:'button[shelfSave]',
  imports:[ShelfIcon],
  host:{
    type:'button', class:'fd-save', 'data-fd':'save',
    '[attr.data-row]':'shelfSave().index', '[disabled]':'shelfSave().saved',
    '[attr.aria-label]':"(shelfSave().saved ? 'In review' : 'Add to review') + ' · ' + shelfSave().jp"
  },
  template:`<svg [shelfIcon]="shelfSave().saved ? 'check' : 'plus'"></svg>`
})
export class ShelfSave {
  readonly shelfSave = input.required<Word>()
}

@Component({
  selector:'button[shelfHear]',
  imports:[ShelfIcon],
  host:{
    type:'button', class:'fd-hear', 'data-fd':'hear',
    '[attr.data-row]':'shelfHear().index', '[attr.aria-label]':"'Listen to ' + shelfHear().jp"
  },
  template:'<svg shelfIcon="audio"></svg>'
})
export class ShelfHear {
  readonly shelfHear = input.required<Word>()
}

@Component({
  selector:'span[shelfReading]',
  template:`
    @let row = shelfReading();
    <strong lang="ja">{{row.jp}}</strong>
    @if (row.jp !== row.reading) { <span lang="ja">{{row.reading}}</span> }
    @if (row.roman) { <small>{{row.roman}}</small> }
  `
})
export class ShelfReading {
  readonly shelfReading = input.required<Word>()
}
