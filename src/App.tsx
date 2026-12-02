import { useLiveQuery } from 'dexie-react-hooks'
import { lazy, Suspense, useEffect, useState } from 'react'
import { db } from './db'
import { Icon, useNow } from './components/ui'
import { rest, useRest } from './rest'
import { fmtDuration } from './utils'
import { HistoryScreen, type HistoryView } from './screens/History'
import { MoreScreen } from './screens/More'
import { WorkoutScreen } from './screens/WorkoutScreen'

// Les graphiques (recharts) ne sont chargés qu'à l'ouverture de ces onglets
const StatsScreen = lazy(() => import('./screens/Stats').then((m) => ({ default: m.StatsScreen })))
const WeightScreen = lazy(() => import('./screens/Weight').then((m) => ({ default: m.WeightScreen })))

type Tab = 'workout' | 'history' | 'stats' | 'weight' | 'more'

const TABS: { id: Tab; label: string; icon: () => React.ReactElement }[] = [
  { id: 'workout', label: 'Séance', icon: Icon.dumbbell },
  { id: 'history', label: 'Historique', icon: Icon.history },
  { id: 'stats', label: 'Stats', icon: Icon.stats },
  { id: 'weight', label: 'Poids', icon: Icon.scale },
  { id: 'more', label: 'Plus', icon: Icon.list },
]

export default function App() {
  const [tab, setTab] = useState<Tab>('workout')
  const [historyView, setHistoryView] = useState<HistoryView>({ kind: 'list' })
  const live = useLiveQuery(() => db.workouts.filter((w) => !w.end).count(), [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [tab, historyView])

  const go = (t: Tab) => {
    if (t === tab && t === 'history') setHistoryView({ kind: 'list' })
    setTab(t)
  }

  return (
    <>
      <main className="app">
        {tab === 'workout' && (
          <WorkoutScreen
            onFinished={(id) => {
              if (id !== undefined) {
                setHistoryView({ kind: 'detail', id })
                setTab('history')
              }
            }}
          />
        )}
        {tab === 'history' && <HistoryScreen view={historyView} setView={setHistoryView} />}
        <Suspense fallback={null}>
          {tab === 'stats' && <StatsScreen />}
          {tab === 'weight' && <WeightScreen />}
        </Suspense>
        {tab === 'more' && <MoreScreen />}
      </main>
      <RestBar />
      <nav className="tabbar">
        <div className="tabbar-inner">
          {TABS.map((t) => (
            <button
              key={t.id}
              className={`tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => go(t.id)}
              aria-current={tab === t.id ? 'page' : undefined}
            >
              {t.id === 'workout' && !!live && <span className="dot" aria-label="Séance en cours" />}
              <t.icon />
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </>
  )
}

function RestBar() {
  const r = useRest()
  const now = useNow(250)
  if (!r) return null
  const left = (r.endAt - now) / 1000
  // Disparaît 30 s après la fin
  if (left < -30) return null
  const over = left <= 0
  const pct = Math.min(100, Math.max(0, (1 - left / r.total) * 100))
  return (
    <div className="rest">
      <div className="rest-inner">
        <div className={`rest-time ${over ? 'over' : ''}`}>{over ? 'Go !' : fmtDuration(Math.ceil(left))}</div>
        <div className="grow small muted">{over ? 'Repos terminé' : 'Repos'}</div>
        <button className="btn sm" onClick={() => rest.add(-15)}>
          −15
        </button>
        <button className="btn sm" onClick={() => rest.add(15)}>
          +15
        </button>
        <button className="btn sm" onClick={() => rest.stop()}>
          ✕
        </button>
        <div className="rest-bar" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
