// Plain script shared by Restore progress and the optional guest preview.
// Both paths must agree on what counts as a damaged course save.
export {inspectProgress, InvalidProgress} from '../aobane/recovery.ts'
export {previewGuest} from './guest-preview.ts'
