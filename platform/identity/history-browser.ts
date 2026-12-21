import {prepare as prepareProfile} from './browser.ts'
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
      identity.history = {
        verified(id) {
          if (owner && owner!==id) void identity.expire()
          else if (!identity.session.aborted) owner = id
        },
        async open(host,store) {
          if (owner && !identity.session.aborted) await showHistory(host,identity,owner,store)
        }
      }
      return identity
    }
  }
}
