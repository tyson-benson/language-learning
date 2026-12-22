import {prepare as prepareProfile} from './browser.ts'
import type {Language} from '../profile/model.ts'
import type {SignIn} from './session.ts'
import {showHistory} from '../sync/history.ts'

// This entry point is excluded from ordinary profile and guest releases.
export async function prepare():Promise<SignIn> {
  const provider = await prepareProfile()
  return {
    ...provider,
    async login(prompt) {
      const identity = await provider.login(prompt)
      let owner:string | undefined
      let settings:Language | undefined
      identity.history = {
        verified(id,profile) {
          if (owner && owner!==id) void identity.expire()
          else if (!identity.session.aborted) {
            owner = id
            const language = profile.languages.find(item=>item.language==='ja')
            settings = language && profile.enrolments.some(item=>item.course==='ja-aobane' && item.language==='ja')
              ? {...language} : undefined
          }
        },
        async open(host,context) {
          if (owner && settings && !identity.session.aborted)
            await showHistory(host,identity,owner,context.store,{context,settings:()=>settings})
        }
      }
      return identity
    }
  }
}
