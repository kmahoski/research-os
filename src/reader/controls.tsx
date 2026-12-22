import { useCallback, useLayoutEffect, useRef } from 'react'
import { NotePencil } from '@phosphor-icons/react'
import { useStudio } from '@/studio/context'
import type { Resource } from '@/domain/model'
export function NoteButton({ r }: { r: Resource }) {
  const { show, selection } = useStudio()
  return (
    <button
      className="note-button"
      aria-label="Add Note"
      title="Add Note"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() =>
        show({
          name: 'Note',
          item: r.id,
          anchor: selection?.id === r.id ? selection.anchor : undefined,
        })
      }
    >
      <NotePencil size={18} />
      <span>Add Note</span>
    </button>
  )
}
export function useScroll(r: Resource) {
  const { desk, jump } = useStudio()
  const ref = useRef<HTMLDivElement>(null)
  const id = r.id,
    pos = r.pos
  const nonce = jump?.id === id ? jump.nonce : ''
  const passage = Boolean(nonce && jump?.anchor.quote)
  // A PDF or image often has no height on the first layout. Restore again
  // when the actual content is ready, without overriding a cited passage.
  const restore = useCallback(() => {
    if (ref.current && !passage) ref.current.scrollTop = desk.position(id).preview
  }, [desk, id, passage])
  useLayoutEffect(() => {
    const el = ref.current!
    restore()
    const remember = () => desk.move(id, { preview: el.scrollTop })
    el.addEventListener('scroll', remember)
    return () => el.removeEventListener('scroll', remember)
  }, [desk, id, pos, nonce, restore])
  return { ref, restore }
}
