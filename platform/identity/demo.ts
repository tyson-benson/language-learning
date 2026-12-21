// This entry is bundled only for the fixed staging origin. Nothing here can
// authenticate with the API. Keep demo edits only for the current document.
import {checkedProfile, newProfile, type Profile} from '../profile/model.ts'
import type {DemoSignIn} from './session.ts'

import {openDemo,openSavedDemo} from '../sync/demo.ts'
import type {Schedule} from '../sync/device.ts'

declare const Learning: {nextReview:Schedule}
const stage = 'https://victorious-pond-040e23300.6.azurestaticapps.net'
const names = ['River','Fern'] as const
const profiles = new Map<string, Profile>()

export async function prepare(): Promise<DemoSignIn> {
  if (location.origin !== stage || window.top !== window.self) throw Error('Demo unavailable')
  let active: AbortController | undefined
  let disposed = false
  function end() {
    const current = active
    active = undefined
    current?.abort()
  }

  return {
    demoNames:names,
    async login(name) {
      if (disposed || active || !name || !names.some(item => item === name)) throw Error('Demo unavailable')
      const controller = active = new AbortController()
      const session = controller.signal
      let snapshot: Profile | undefined
      const requireEnrolment = () => {
        session.throwIfAborted()
        if (!profiles.get(name)?.enrolments.some(e => e.course === 'ja-aobane' && e.language === 'ja'))
          throw Error('Save enrolment first')
      }
      return {
        demo:name, session,
        openSync(update) {
          requireEnrolment()
          return openDemo(name,session,Learning.nextReview,update)
        },
        async openSavedSync(update) {
          requireEnrolment()
          return openSavedDemo(name,session,Learning.nextReview,update)
        },
        async expire() { if (active === controller) end() },
        store:{
          async load() {
            session.throwIfAborted()
            snapshot = profiles.get(name)
            return snapshot ? structuredClone(snapshot) : {...newProfile(), displayName:name}
          },
          async save(profile) {
            session.throwIfAborted()
            if (profiles.get(name) !== snapshot) throw Error('Demo changed')
            snapshot = structuredClone(checkedProfile(profile))
            profiles.set(name,snapshot)
          }
        }
      }
    },
    async logout() { end() },
    dispose() { disposed = true; end() }
  }
}
