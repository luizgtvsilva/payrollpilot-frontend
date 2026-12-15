import { useEffect, useState } from 'react'
import { USERS, api, getUser, setUser as saveUser } from './api.ts'
import type { Client } from './api.ts'
import { parseRoute } from './flow.ts'
import { ErrorLines, Link } from './ui.tsx'
import { StartPage } from './StartPage.tsx'
import { UploadPage } from './UploadPage.tsx'

export function App() {
  const [user, setUser] = useState(getUser)
  const [route, setRoute] = useState(() => parseRoute(location.pathname))
  const [clients, setClients] = useState<Client[]>([])
  const [clientsError, setClientsError] = useState<unknown>(null)
  const [context, setContext] = useState('')

  useEffect(() => {
    const onPop = () => setRoute(parseRoute(location.pathname))
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    let cancelled = false
    setClients([])
    setClientsError(null)
    api<Client[]>('/clients').then(
      (list) => { if (!cancelled) setClients(list) },
      (e) => { if (!cancelled) setClientsError(e) },
    )
    return () => { cancelled = true }
  }, [user])

  const changeUser = (next: string) => {
    saveUser(next)
    setUser(next)
  }

  return (
    <>
      <header className="topbar">
        <span>
          <Link to="/" className="brand">PayrollPilot</Link>
          {context ? <span className="context"> · {context}</span> : null}
        </span>
        <label>
          Acting as{' '}
          <select value={user} onChange={(e) => changeUser(e.target.value)}>
            {USERS.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </label>
      </header>
      <main>
        {clientsError ? <ErrorLines error={clientsError} /> : null}
        {route.page === 'start'
          ? <StartPage key={user} clients={clients} />
          : <UploadPage key={`${user}:${route.id}`} route={route} clients={clients} onContext={setContext} />}
      </main>
    </>
  )
}
