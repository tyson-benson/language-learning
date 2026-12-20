import {Component, input} from '@angular/core'

// The same stroke artwork and viewBox as the classic course controls.
export const paths = {
  book: 'M12 6Q7 2 2 5v15q5-3 10 0 5-3 10 0V5q-5-3-10 1v14',
  pad: 'M7 5c-3 0-4 3-5 10-1 6 3 5 6 0h8c3 5 7 6 6 0-1-7-2-10-5-10zM6 10h4m-2-2v4m7-1h.1m2.4-2h.1',
  ridge: 'M1 19 10 4l5 8 3-5 5 12ZM7 10l3 2 3-2m-2 9 4-7',
  heart: 'M12 20.8 3.4 12.2A5.9 5.9 0 0 1 12 4.3a5.9 5.9 0 0 1 8.6 7.9Z',
  chev: 'm6 9 6 6 6-6',
  close: 'M5 5l14 14M19 5 5 19',
  audio: 'M11 4 5 9H2v6h3l6 5zM15 8q4 4 0 8M18 4q7 8 0 16',
  play: 'M6 3.8Q6 2 8 3L21 11Q22.5 12 21 13L8 21Q6 22 6 20Z',
  talk: 'M5 15H3V4h14v3M8 8h13v10h-3l-4 4v-4H8zM11 12h7m-7 3h4'
}
export type Icon = keyof typeof paths

@Component({
  selector: 'svg[studioIcon]',
  host: {
    viewBox: '0 0 24 24', 'aria-hidden':'true', fill:'none', stroke:'currentColor',
    'stroke-width':'1.8', 'stroke-linecap':'round', 'stroke-linejoin':'round'
  },
  template: `<svg:path [attr.d]="paths[studioIcon()]" [attr.stroke]="studioIcon() === 'play' ? 'none' : null" [attr.fill]="studioIcon() === 'play' ? 'currentColor' : null" />`
})
export class StudioIcon {
  readonly paths = paths
  readonly studioIcon = input.required<Icon>()
}
