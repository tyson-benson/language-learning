import {prepare as prepareProfile} from './browser.ts'
import type {Language, Profile} from '../profile/model.ts'
import type {Identity, SignIn} from './session.ts'
import {travelProfile} from './travel.ts'
import {showHistory} from '../sync/history.ts'

// This entry point is excluded from ordinary profile and guest releases.
export async function prepare():Promise<SignIn> {
  const provider = await prepareProfile()
  return {
    ...provider,
    async login(prompt,remember) { return withHistory(await provider.login(prompt,remember)) },
    resume() {
      const identity = provider.resume?.()
      return identity && withHistory(identity)
    }
  }
}

// Only a private device can restore an offline enrolment. Remote access
// still requires a verified profile and the original device registration.
function withHistory(identity:Identity) {
  let owner:string | undefined
  let settings:Language | undefined
  let saved:Profile | undefined
  function select(id:string, profile:Profile) {
    owner = id
    const language = profile.languages.find(item=>item.language==='ja')
    settings = language && profile.enrolments.some(item=>item.course==='ja-aobane' && item.language==='ja')
      ? {...language} : undefined
  }
  const travel = identity.remembered ? travelProfile(identity,localStorage,select) : undefined
  if (travel) identity.profiles = travel.profiles
  identity.history = {
    verified(id,profile) {
      if (owner && owner!==id) void identity.expire()
      else if (!identity.session.aborted) {
        travel?.save(id,profile)
        saved = structuredClone(profile)
        select(id,profile)
      }
    },
    enrolled:()=>!!settings && !identity.session.aborted,
    async open(host,context,dashboard) {
      if (owner && settings && !identity.session.aborted)
        await showHistory(host,identity,owner,context.store,{
          context, settings:()=>settings, profile:()=>saved, travel
        },dashboard)
    }
  }
  return identity
}
