import {wordForms} from './forms.ts'
import {createGlossary} from './lookup.ts'

// Non-UI clients can use the complete Japanese glossary directly.
export const editorial = createGlossary(wordForms)
