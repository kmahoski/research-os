import { Minus, Plus, ArrowCounterClockwise, Moon, Sun, Desktop } from '@phosphor-icons/react'
import { Action } from '@/ui/primitives'
import { useStudio } from './context'
import { defaults } from './preferences'

export function Appearance() {
  const { w, edit, show, prefs, change } = useStudio()
  return (
    <div className="display-settings">
      <div className="display-row">
        <span>Theme</span>
        <div role="group" aria-label="Theme" className="segments">
          {(['light', 'dark', 'system'] as const).map((t, i) => {
            const Glyph = [Sun, Moon, Desktop][i]
            return (
              <button
                key={t}
                aria-pressed={w.theme === t}
                onClick={() => {
                  edit((data) => {
                    data.theme = t
                  })
                  show(null)
                }}
              >
                <Glyph size={16} />
                {t[0].toUpperCase() + t.slice(1)}
              </button>
            )
          })}
        </div>
      </div>
      <div className="display-row">
        <span>Controls</span>
        <div role="group" aria-label="Control density" className="segments">
          {(['standard', 'compact'] as const).map((density) => (
            <button
              key={density}
              aria-pressed={prefs.density === density}
              onClick={() => change({ density })}
            >
              {density === 'compact' ? 'Compact' : 'Standard'}
            </button>
          ))}
        </div>
      </div>
      <div className="display-sample" aria-label="Reading sample">
        <span>Reading Preview</span>
        <p>A note brings an idea back to its source.</p>
      </div>
      <div className="display-row">
        <span>Reading Font</span>
        <div role="group" aria-label="Reading Font" className="segments">
          {(['serif', 'sans'] as const).map((face) => (
            <button key={face} aria-pressed={prefs.face === face} onClick={() => change({ face })}>
              {face === 'serif' ? 'Source Serif' : 'Inter'}
            </button>
          ))}
        </div>
      </div>
      <div className="display-row">
        <span>Text Size</span>
        <div className="stepper">
          <Action
            label="Decrease Text Size"
            icon={Minus}
            disabled={prefs.size <= 80}
            onClick={() => change({ size: prefs.size - 5 })}
          />
          <button
            title="Reset Text Size"
            aria-label={'Reset Text Size · ' + prefs.size + '%'}
            onClick={() => change({ size: 100 })}
          >
            {prefs.size}%
          </button>
          <Action
            label="Increase Text Size"
            icon={Plus}
            disabled={prefs.size >= 140}
            onClick={() => change({ size: prefs.size + 5 })}
          />
        </div>
      </div>
      <div className="display-row">
        <span>Line Spacing</span>
        <div role="group" aria-label="Line Spacing" className="segments">
          {(['compact', 'standard', 'relaxed'] as const).map((spacing) => (
            <button
              key={spacing}
              aria-pressed={prefs.spacing === spacing}
              onClick={() => change({ spacing })}
            >
              {spacing[0].toUpperCase() + spacing.slice(1)}
            </button>
          ))}
        </div>
      </div>
      <div className="display-row">
        <span>Page Width</span>
        <div role="group" aria-label="Page Width" className="segments">
          {(['narrow', 'standard', 'wide'] as const).map((width) => (
            <button
              key={width}
              aria-pressed={prefs.width === width}
              onClick={() => change({ width })}
            >
              {width[0].toUpperCase() + width.slice(1)}
            </button>
          ))}
        </div>
      </div>
      <div className="display-row">
        <small>Reading preferences apply in this browser.</small>
        <button className="text-action" onClick={() => change(defaults)}>
          <ArrowCounterClockwise size={15} />
          Reset Layout
        </button>
      </div>
    </div>
  )
}
