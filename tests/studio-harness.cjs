const { dashboard } = require('../platform/studio.ts')
const { resolveTrack, resolveCourseLink } = require('../platform/aobane/routes.ts')
const { aobane } = require('../platform/aobane/adapter.ts')
const { script } = require('../platform/player/script.ts')

// Run the course against the same page, route and transcript models as Angular.
// Capture component inputs and dispatch their actions. Rendering, keyboard
// behaviour, audio highlights and focus are covered in the browser suites.
module.exports = function studioHarness() {
  const ui = {}
  const LearningShell = {
    guestLanguage() { return undefined },
    resolveTrack, resolveCourseLink,
    connect(controller, currentPage) {
      ui.studio = aobane(controller)
      ui.dashboard = () => dashboard(ui.studio, Date.now())
      return {
        hide() {
          ui.page = ui.practice = ui.reader = ui.snapshot = undefined
          ui.player = ui.guide = ui.failure = undefined
        },
        get visible() { return !!ui.page },
        get reading() { return !!ui.reader },
        showStatus(status) { ui.status = status },
        showNavigation(nav) { ui.nav = nav },
        show() { ui.page = currentPage() },
        refresh() {
          if (ui.page) ui.page = currentPage()
          if (ui.reader) ui.reader = ui.snapshot()
        },
        showLoading() {},
        showFailure(host, message, retry, back) { ui.failure = {message, retry, back} },
        showReader(host, snapshot) {
          ui.snapshot = snapshot
          ui.reader = snapshot()
        },
        showPractice(host, practice, ready) {
          ui.practice = practice
          ui.completion = undefined
          const {kind,api} = practice
          if (kind === 'badge') api.onAudioComplete(message => { ui.completion = message })
          const words = kind === 'badge' || [0,2,3].includes(api.step)
          ready({guideRoot:words ? host : undefined, focus() {}})
        },
        renderRecording() {},
        warmPlayer() {},
        showPlayer(host, {api,state}, start) {
          const project = script(api.script)
          const player = ui.player = {api,state}
          start((controls, boundary) => {
            if (controls) player.state = controls
            if (boundary) player.frame = project(boundary)
          })
        },
        openWordGuide(host, adapter) {
          ui.guide = adapter
          return {close() {}, follow() {}, stopSound() {}, update() {}}
        },
        openShelfDialog(model) {
          const dialog = {open:true}
          ui.shelf = {model}
          return {
            dialog, ready:false,
            start() { this.ready = true; model.refresh() },
            update(page) { ui.shelf.page = page },
            focus() {}, message() {}, select() {},
            destroy() { dialog.open = false; ui.shelf = undefined }
          }
        }
      }
    }
  }
  return {ui, LearningShell}
}
