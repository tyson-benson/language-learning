// Continuous position comes from the media clock. Only a change in cue,
// spoken word or controls should ask Angular to render the transcript.
export interface Playhead {
  readonly position: number
  readonly index: number
  readonly track: {
    readonly duration: number
    readonly slides?: readonly {at: number; file: string; alt: string}[]
  }
}

export function timeline(slider: HTMLInputElement, elapsed: HTMLElement, clock: (seconds: number) => string) {
  let duration: number | undefined
  let second: number | undefined
  return ({position, track}: Playhead) => {
    const changed = duration !== track.duration
    if (changed) {
      duration = track.duration
      slider.max = String(duration)
    }
    slider.value = String(position)
    slider.style.setProperty('--played', 100 * position / track.duration + '%')
    if (changed || second !== Math.round(position)) {
      second = Math.round(position)
      const label = clock(position)
      elapsed.textContent = label
      slider.setAttribute('aria-valuetext', label + ' of ' + clock(track.duration))
    }
  }
}
