import {prepare as prepareProfile} from './browser.ts'
import type {Language, Profile} from '../profile/model.ts'
import type {Identity, SignIn} from './session.ts'
import {showHistory} from '../sync/history.ts'

// This entry point is excluded from ordinary profile and guest releases.
export async function prepare():Promise<SignIn> {
  const provider = await prepareProfile()
  return {
    ...provider,
    async login(prompt) { return withHistory(await provider.login(prompt)) },
    resume() {
      const identity = provider.resume?.()
      return identity && withHistory(identity)
    }
  }
}

// A cached account is only a sign-in hint. Require a fresh verified
// profile and saved enrolment before reading or writing study history.
function withHistory(identity:Identity) {
  let owner:string | undefined
  let settings:Language | undefined
  let saved:Profile | undefined
  identity.history = {
    verified(id,profile) {
      if (owner && owner!==id) void identity.expire()
      else if (!identity.session.aborted) {
        owner = id
        saved = structuredClone(profile)
        const language = profile.languages.find(item=>item.language==='ja')
        settings = language && profile.enrolments.some(item=>item.course==='ja-aobane' && item.language==='ja')
          ? {...language} : undefined
      }
    },
    enrolled:()=>!!settings && !identity.session.aborted,
    async open(host,context,dashboard) {
      if (owner && settings && !identity.session.aborted)
        await showHistory(host,identity,owner,context.store,{context,settings:()=>settings,profile:()=>saved},dashboard)
    }
  }
  return identity
}
