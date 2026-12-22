'use client'
import { useCallback, useEffect, useState } from 'react'
import { current, createWorkspace, readWorkspace, selectWorkspace } from '@/storage/library'
import { Session } from '@/storage/session'
import { example } from '@/domain/example'
import { emptyPackage, problem } from '@/domain/model'
import { Studio } from '@/studio/Studio'

export default function Page() {
  const [session, setSession] = useState<Session>()
  const [error, setError] = useState('')
  const load = useCallback(async (id?: string) => {
    try {
      const key = id ?? (await current()) ?? (await createWorkspace(emptyPackage(example()), true))
      const workspace = await readWorkspace(key)
      if (id) await selectWorkspace(id)
      setSession(new Session(key, workspace))
      setError('')
    } catch (e) {
      setError(problem(e))
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load])
  if (error)
    return (
      <main className="boot">
        <h1>Local Workspace Unavailable</h1>
        <p>{error}</p>
        <p>
          Check browser storage permissions and available space. Your saved data has not been
          cleared.
        </p>
        <button onClick={() => load()}>Retry</button>
      </main>
    )
  if (!session)
    return (
      <main className="boot" role="status">
        <strong>Research OS</strong>
        <p>Opening local workspace…</p>
      </main>
    )
  return <Studio session={session} key={session.key} load={load} />
}
