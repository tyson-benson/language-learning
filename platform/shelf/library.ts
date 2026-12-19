import {Component, input} from '@angular/core'
import {ShelfIcon, ShelfLinks, type TopicLink} from './shared.ts'

type Entry = TopicLink & {detail:string; match:number}
type Group = {title:string; seal:string; count:number; items?:readonly Entry[]}
export type LibraryPage = {
  kind:'library'
  query:string
  quick:readonly TopicLink[]
  results: {groups:readonly Group[]} | {matches:readonly Entry[]; status:string}
}

@Component({
  selector:'button[shelfEntry]',
  imports:[ShelfIcon],
  host:{
    type:'button', class:'fd-entry', 'data-fd':'open',
    '[attr.data-id]':'shelfEntry().id', '[attr.data-match]':'shelfEntry().match'
  },
  template:`
    <span>{{shelfEntry().title}}<small>{{shelfEntry().detail}}</small></span><svg shelfIcon="chev"></svg>
  `
})
class ShelfEntry {
  readonly shelfEntry = input.required<Entry>()
}

@Component({
  selector:'studio-library',
  host:{class:'fd-library', style:'display:block'},
  imports:[ShelfIcon, ShelfLinks, ShelfEntry],
  template:`
    @let page = api();
    @let result = page.results;
    <h3>Explore Japanese</h3>
    <label class="fd-search">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
      <input type="search" id="fd-search" [attr.value]="page.query" aria-label="Find a topic or word" placeholder="Find a topic or word" autocomplete="off">
    </label>
    <div id="fd-quick" [hidden]="!!page.query.trim()">
      <div class="fd-links" [shelfLinks]="page.quick" [label]="false"></div>
    </div>
    <div id="fd-list">
      @if ('matches' in result) {
        <p class="small" role="status">{{result.status}}</p>
        @for (item of result.matches; track item.id) { <button [shelfEntry]="item"></button> }
      } @else {
        @for (group of result.groups; track $index) {
          <div class="fd-group">
            <button type="button" data-fd="group" [attr.data-i]="$index" [attr.aria-expanded]="!!group.items">
              <span class="fd-seal" lang="ja">{{group.seal}}</span><span>{{group.title}}<small>{{group.count}} topics</small></span><svg shelfIcon="chev"></svg>
            </button>
            @if (group.items) {
              @for (entry of group.items; track entry.id) { <button [shelfEntry]="entry"></button> }
            }
          </div>
        }
      }
    </div>
  `
})
export class LibraryComponent {
  readonly api = input.required<LibraryPage>()
}
