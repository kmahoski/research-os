import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useStudio } from './context'

// Search terms, filters, and scroll positions belong to the current session.
// They are deliberately excluded from IndexedDB, the recovery journal and backups.
export type PageState = {
  query: string
  type: string
  tag: string
  author: string
  status: string
  filter: string
  color: string
  sort: string
  favorites: boolean
  advanced: boolean
  limit: number
  noteLimit: number
  scroll: number
  path: string[]
  offset: number
  kind: string
}
export function usePageValue<K extends keyof PageState>(key: K, initial: PageState[K]) {
  const { pages, route } = useStudio()
  const [value, setValue] = useState<PageState[K]>(() => pages.get(route)?.[key] ?? initial)
  useLayoutEffect(() => {
    pages.set(route, { ...pages.get(route), [key]: value })
  }, [pages, route, key, value])
  return [value, setValue] as const
}

export function CollectionScroll({ children }: { children: ReactNode }) {
  const { pages, route } = useStudio()
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    if (route === 'Settings') return
    el.scrollTop = pages.get(route)?.scroll ?? 0
    return () => {
      pages.set(route, { ...pages.get(route), scroll: el.scrollTop })
    }
  }, [pages, route])
  return (
    <div className="page-scroll" ref={ref} tabIndex={-1}>
      {children}
    </div>
  )
}
