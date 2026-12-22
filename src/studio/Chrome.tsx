import { useEffect, useRef } from 'react'
import {
  FolderSimple,
  Plus,
  SidebarSimple,
  Sidebar,
  Sun,
  Moon,
  Desktop,
  ArrowsOut,
  ArrowsIn,
  Columns,
  ArrowLeft,
  CaretDown,
  CaretUpDown,
  CaretRight,
  GearSix,
  MagnifyingGlass,
  CheckCircle,
  ArrowClockwise,
  WarningCircle,
  Stack,
  Archive,
  HardDrive,
  X,
  Command,
  Keyboard,
} from '@phosphor-icons/react'
import { useStudio, routes } from './context'
import { getItem, closeTab, byId, assetTypes } from '@/domain/model'
import { Action, Kind } from '@/ui/primitives'

import { destinationIcons } from './destinations'
export function Rail({ close }: { close: () => void }) {
  const { w, edit, route, go, mobile, show, inspected: current } = useStudio()
  const chosen =
    route !== 'Studio'
      ? route
      : current?.type === 'Experiment'
        ? 'Experiments'
        : current && assetTypes.includes(current.type)
          ? 'Research Assets'
          : current?.authored
            ? 'Documents'
            : current?.format === 'Reference' && current.reference
              ? 'References'
              : 'Library'
  const side = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!mobile) return
    const main = document.querySelector('main')!
    const before = document.activeElement
    main.inert = true
    side.current?.querySelector('button')?.focus()
    return () => {
      main.inert = false
      if (before instanceof HTMLElement) before.focus()
    }
  }, [mobile])
  return (
    <>
      {mobile && <div className="scrim" onClick={close} />}
      <aside className="rail" ref={side} aria-label="Workspace navigation">
        <div className="brand">
          <div className="brand-icon">
            <Stack size={24} weight="fill" />
          </div>
          Research OS{mobile && <Action icon={X} label="Close Navigation" onClick={close} />}
        </div>
        <button
          className="search-trigger"
          title="Search Workspace"
          aria-keyshortcuts="Meta+K Control+K"
          onClick={() => show({ name: 'Search' })}
        >
          <MagnifyingGlass />
          Search
          <kbd aria-hidden>
            {/Mac|iPhone|iPad/.test(navigator.platform) ? <Command size={12} /> : 'Ctrl '}K
          </kbd>
        </button>
        <nav className="nav-list" aria-label="Workspace">
          {routes.slice(0, -1).map((label, i) => {
            const Glyph = destinationIcons[label]
            return (
              <button
                aria-current={chosen === label ? 'page' : undefined}
                className={'nav-link nav-' + i}
                key={label}
                onClick={() => go(label)}
              >
                <Glyph size={19} weight={chosen === label ? 'duotone' : 'regular'} />
                {label}
              </button>
            )
          })}
          <div className="project-label">
            <button
              onClick={() => go('Projects')}
              aria-current={route === 'Projects' ? 'page' : undefined}
            >
              Projects
            </button>
            <Action label="New Project" icon={Plus} onClick={() => show({ name: 'Project' })} />
          </div>
          {w.projects
            .filter((p) => !p.archived)
            .map((p, i) => (
              <button
                className={'nav-link project-link tone' + (i % 5)}
                key={p.id}
                aria-current={w.project === p.id ? 'true' : undefined}
                onClick={() => {
                  edit((data) => {
                    data.project = p.id
                  })
                  go('Projects')
                }}
                title={p.name}
              >
                <FolderSimple size={18} weight="duotone" />
                <span className="truncate">{p.name}</span>
              </button>
            ))}
        </nav>
        <div className="rail-bottom">
          <button
            className="nav-link"
            aria-current={route === 'Archive' ? 'page' : undefined}
            onClick={() => go('Archive')}
          >
            <Archive size={19} />
            Archive
          </button>
          <div className="settings-row">
            <button
              className="nav-link"
              aria-current={route === 'Settings' ? 'page' : undefined}
              onClick={() => go('Settings')}
            >
              <GearSix size={19} />
              Settings
            </button>
            <Action
              icon={Keyboard}
              label="Keyboard Shortcuts"
              onClick={() => show({ name: 'Shortcuts' })}
            />
          </div>
          <button
            className="profile"
            title={w.name + ' · Manage Local Workspaces'}
            onClick={() => go('Settings')}
          >
            <span className="avatar">
              <HardDrive size={19} />
            </span>
            <span className="grow truncate">
              <strong className="truncate">{w.name}</strong>
              <small>{w.example ? 'Fictional example' : 'Local workspace'}</small>
            </span>
            <CaretUpDown size={16} />
          </button>
        </div>
      </aside>
    </>
  )
}

export function Header({ toggle, rail }: { toggle: () => void; rail: boolean }) {
  const { w, route, session, show } = useStudio()
  const { status } = session.get()
  const project = byId(w.projects, w.project)
  const item = getItem(w, w.active)
  const studio =
    route === 'Studio'
      ? w.split
        ? 'Split View'
        : item?.authored
          ? 'Writing Studio'
          : 'Reading Studio'
      : route
  const Appearance = w.theme === 'dark' ? Moon : w.theme === 'system' ? Desktop : Sun
  const Saved =
    status === 'Saving' ? ArrowClockwise : status === 'Unsaved' ? WarningCircle : CheckCircle
  return (
    <header className="topbar">
      <Action
        label={rail ? 'Collapse Navigation' : 'Open Navigation'}
        icon={SidebarSimple}
        onClick={toggle}
      />
      <button
        className="project-switch"
        onClick={() => show({ name: 'Projects' })}
        title="Switch Project"
      >
        <span className="truncate">{project?.name || 'All Projects'}</span>
        <CaretDown size={13} />
      </button>
      <CaretRight className="crumb" size={13} />
      <strong className="studio-title truncate">{studio}</strong>
      <div className="grow" />
      <div
        className="save-state"
        role="status"
        aria-label={status}
        title={status}
        data-state={status}
      >
        <Saved size={17} />
        <span>{status}</span>
      </div>
      {!rail && (
        <Action
          className="quick-search"
          label="Search Workspace"
          icon={MagnifyingGlass}
          onClick={() => show({ name: 'Search' })}
        />
      )}
      <Action label="Appearance" icon={Appearance} onClick={() => show({ name: 'Appearance' })} />
      <button className="primary new" onClick={() => show({ name: 'New' })}>
        <Plus weight="bold" size={16} />
        New
        <CaretDown size={13} />
      </button>
    </header>
  )
}

export function Tabs({ toggleFocus }: { toggleFocus: () => void }) {
  const {
    w,
    edit,
    route,
    go,
    focus,
    open,
    back,
    show,
    inspector,
    inspect,
    focused,
    focusPane,
    mobile,
  } = useStudio()
  const pair = route === 'Studio' && w.split && w.active ? [w.split, w.active] : []
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    list.current
      ?.querySelector('[aria-current="page"]')
      ?.closest('.tab')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [focused, route, w.split])
  if (!w.tabs.length) return null
  function tab(id: string) {
    const r = getItem(w, id)!
    const active = route === 'Studio' && id === focused
    return (
      <div className={'tab' + (active ? ' active' : '')} key={id}>
        <button
          className="tab-name"
          aria-current={active ? 'page' : undefined}
          onClick={() => {
            if (!pair.includes(id)) return open(id)
            focusPane(id)
            if (mobile) inspect(null)
          }}
          title={r.title}
          aria-label={r.title}
        >
          <Kind r={r} size={17} />
          <span className="truncate">{r.short || r.title}</span>
        </button>
        <Action
          label={'Close ' + r.title}
          icon={X}
          onClick={(e) => {
            edit((d) => closeTab(d, id))
            if (w.tabs.length === 1 && route === 'Studio') go('Home')
            if (e.detail === 0)
              requestAnimationFrame(() => {
                const bar = list.current
                const next =
                  bar?.querySelector<HTMLElement>('[aria-current="page"]') ??
                  bar?.querySelector('button')
                next?.focus()
              })
          }}
        />
      </div>
    )
  }
  return (
    <div className="tab-strip">
      {route !== 'Studio' && w.active && (
        <button
          className="back return-work"
          onClick={() => go('Studio')}
          aria-label="Return to Studio"
          title={'Return to ' + getItem(w, w.active)?.title}
        >
          <ArrowLeft size={16} />
          Studio
        </button>
      )}
      {back && route === 'Studio' && (
        <button className="back" onClick={back}>
          <ArrowLeft size={16} />
          Back
        </button>
      )}
      <div className="tabs" ref={list} aria-label="Open documents">
        {pair.length > 0 && (
          <div role="group" aria-label="Split Documents" className="tab-pair">
            {pair.map(tab)}
          </div>
        )}
        {w.tabs.filter((id) => !pair.includes(id)).map(tab)}
        <Action
          label="Open Another Resource"
          icon={Plus}
          onClick={() => show({ name: 'Search' })}
        />
      </div>
      {route === 'Studio' && (
        <div className="tab-actions">
          <Action
            label={w.split ? 'Close Split' : 'Split View'}
            icon={Columns}
            aria-pressed={!!w.split}
            onClick={() => (w.split ? open(focused ?? w.active!) : show({ name: 'Split' }))}
          />
          <Action
            label={focus ? 'Exit Focus Mode' : 'Focus Mode'}
            icon={focus ? ArrowsIn : ArrowsOut}
            onClick={toggleFocus}
          />
          {!focus && (
            <Action
              className="right-sidebar"
              label={inspector ? 'Hide Inspector' : 'Show Inspector'}
              aria-pressed={!!inspector}
              icon={Sidebar}
              onClick={() => inspect(inspector ? null : 'Notes')}
            />
          )}
        </div>
      )}
    </div>
  )
}
