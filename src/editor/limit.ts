import { EditorState } from '@codemirror/state'
import { sourceLimit, textLimitMessage } from '@/domain/model'

// Reject the edit before it can put the editor ahead of the validated workspace.
export function limitSource(report: (message: string) => void) {
  return EditorState.changeFilter.of(({ changes }) => {
    if (changes.newLength <= sourceLimit) return true
    report(textLimitMessage + ' The previous source is unchanged.')
    return false
  })
}
