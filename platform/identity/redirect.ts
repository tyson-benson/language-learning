import {broadcastResponseToMainFrame} from '@azure/msal-browser/redirect-bridge'

// The isolated popup callback must never boot the course or log the response.
broadcastResponseToMainFrame().catch(() => {
  document.body.textContent = 'Close this window and try signing in again from your profile.'
})
