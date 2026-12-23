import {signal} from '@angular/core'

type AppWindow = Window & {
  aobaneInstallPrompt?: {prompt():Promise<unknown>}
  aobaneInstalled?: boolean
}

function instructions({userAgent, maxTouchPoints}:Navigator) {
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1))
    return 'In Safari, tap Share → Add to Home Screen. Turn on Open as Web App if shown, then tap Add.'
  if (/Macintosh/.test(userAgent) && /Version\/.+Safari\//.test(userAgent))
    return 'In Safari, choose File → Add to Dock, then Add.'
  return 'Look for Install app or Add to Home Screen in your browser menu. If unavailable, try Chrome or Edge.'
}

// Account study lives in a same-origin frame. The browser gives the prompt
// to the outer page, which can receive it before this panel even loads.
export function appInstallation(frame:Window) {
  const host = frame.top as AppWindow | null
  try {
    if (!host?.document.querySelector('link[rel~="manifest"]')) return
  } catch { return } // Embedded outside the app.
  const display = host.matchMedia('(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)')
  const mode = signal<'hidden'|'ready'|'asking'|'help'|'installed'>('hidden')
  const failed = signal(false)
  const changed = 'aobane-install-changed'
  const device:Navigator & {standalone?:boolean} = host.navigator
  const refresh = () => {
    if (display.matches || device.standalone) mode.set('hidden')
    else if (host.aobaneInstalled) mode.set('installed')
    else mode.set(host.aobaneInstallPrompt ? 'ready' : 'help')
  }
  refresh()
  host.addEventListener(changed,refresh)
  display.addEventListener('change',refresh)
  return {
    mode, failed, instructions:instructions(device),
    async install() {
      if (mode() !== 'ready') return
      const prompt = host.aobaneInstallPrompt
      if (!prompt) return refresh()
      // A prompt can be used once. Invoke it synchronously with the click.
      delete host.aobaneInstallPrompt
      mode.set('asking')
      try {
        // Only appinstalled confirms completion. A choice can still fail.
        await prompt.prompt()
      } catch { failed.set(true) }
      refresh()
    },
    destroy() {
      host.removeEventListener(changed,refresh)
      display.removeEventListener('change',refresh)
    }
  }
}
