import { useCallback, useState } from 'react'
import { z } from '../domain/schema'

const preferences = z.object({
  face: z.enum(['serif', 'sans']).catch('serif'),
  width: z.enum(['narrow', 'standard', 'wide']).catch('standard'),
  spacing: z.enum(['compact', 'standard', 'relaxed']).catch('standard'),
  density: z.enum(['standard', 'compact']).catch('standard'),
  wrapCode: z.boolean().nullable().catch(null),
  size: z.number().int().min(80).max(140).catch(100),
  inspector: z.number().int().min(288).max(500).nullable().catch(null),
})
export type Preferences = z.infer<typeof preferences>
export const defaults = preferences.parse({})
const key = 'ros/display'
function read() {
  try {
    return preferences.parse(JSON.parse(localStorage.getItem(key) ?? '{}'))
  } catch {
    return defaults
  }
}
export function usePreferences() {
  const [prefs, set] = useState(read)
  const change = useCallback((values: Partial<Preferences>) => {
    set((previous) => preferences.parse({ ...previous, ...values }))
  }, [])
  return { prefs, change }
}
export function storePreferences(value: Preferences) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Appearance remains usable for this visit even if storage is blocked.
  }
}
