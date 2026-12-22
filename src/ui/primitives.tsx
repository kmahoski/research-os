import { useLayoutEffect, useId, useRef, type ReactNode, type ButtonHTMLAttributes } from 'react'
import {
  X,
  FileText,
  FileCode,
  FilePdf,
  BookOpen,
  Table,
  Article,
  Flask,
  Graph,
  ImageSquare,
  Check,
  type Icon,
} from '@phosphor-icons/react'
import { isCode, colors, type Resource } from '@/domain/model'
import { useStudio } from '@/studio/context'

export function Action({
  label,
  icon: Glyph,
  className = '',
  ...props
}: { label: string; icon: Icon } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={'icon-button ' + className}
      aria-label={label}
      title={label}
      {...props}
    >
      <Glyph size={19} />
    </button>
  )
}
export function Kind({ r, size = 18 }: { r: Resource; size?: number }) {
  const Glyph =
    r.format === 'PDF'
      ? FilePdf
      : r.type === 'Experiment'
        ? Flask
        : r.format === 'CSV'
          ? Table
          : r.format === 'Image'
            ? ImageSquare
            : r.format === 'Explorer' || r.format === 'Diagram'
              ? Graph
              : isCode(r)
                ? FileCode
                : r.authored
                  ? FileText
                  : r.type === 'Paper'
                    ? Article
                    : BookOpen
  return (
    <Glyph
      size={size}
      className={
        'kind ' + (isCode(r) ? 'code' : r.authored ? 'doc' : r.format === 'PDF' ? 'pdf' : 'paper')
      }
    />
  )
}
export function Dialog({
  title,
  children,
  wide = false,
  onClose,
}: {
  title: string
  children: ReactNode
  wide?: boolean
  onClose?: () => void
}) {
  const { show } = useStudio()
  const ref = useRef<HTMLDialogElement>(null)
  const close = onClose ?? (() => show(null))
  const heading = useId()
  useLayoutEffect(() => {
    const dialog = ref.current!
    const previous = document.activeElement
    dialog.showModal()
    const input = dialog.querySelector<HTMLElement>('[data-autofocus]')
    if (input) input.focus()
    return () => {
      dialog.close()
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={heading}
      className={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <div className="dialog-heading">
        <h2 id={heading}>{title}</h2>
        <Action icon={X} label="Close" onClick={close} />
      </div>
      <div className="dialog-body">{children}</div>
    </dialog>
  )
}
export function Buttons({ children, cancel = true }: { children: ReactNode; cancel?: boolean }) {
  const { show } = useStudio()
  return (
    <div className="buttons">
      {cancel && (
        <button type="button" className="secondary" onClick={() => show(null)}>
          Cancel
        </button>
      )}
      {children}
    </div>
  )
}
export function Palette({ value, onChange }: { value: number; onChange: (c: number) => void }) {
  return (
    <div className="palette" role="group" aria-label="Highlight Color">
      {colors.map((color, i) => (
        <button
          key={color}
          className={'swatch c' + i}
          aria-pressed={value === i}
          aria-label={color}
          title={color}
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onChange(i)}
        >
          {value === i && <Check weight="bold" size={13} />}
        </button>
      ))}
    </div>
  )
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children}
    </div>
  )
}
