import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { db, type ExerciseKind } from '../db'
import {
  doneSets,
  exerciseMap,
  fmtDate,
  fmtDuration,
  fmtNum,
  getWeeklyGoal,
  METRIC_LABEL,
  sessionMetric,
  summarizeSets,
  WEEK_MS,
  weekStart,
  workoutSetCount,
} from '../utils'
import { setScore } from '../workout'

export const AXIS = { fill: '#6b7280', fontSize: 12 }
export const GRID = '#2c313a'
export const ACCENT = '#4f9cf9'

export function ChartTooltip({
  active,
  payload,
  label,
  fmt,
}: {
  active?: boolean
  payload?: { value: number }[]
  label?: string | number
  fmt: (v: number, label: string | number | undefined) => string
}) {
  if (!active || !payload?.length) return null
  return <div className="tooltip">{fmt(payload[0].value, label)}</div>
}

function fmtMetric(kind: ExerciseKind, v: number): string {
  if (kind === 'time') return fmtDuration(v)
  if (kind === 'cardio') return `${fmtNum(v, 2)} km`
  if (kind === 'weight') return `${fmtNum(v, 0)}`
  return `${fmtNum(v, 0)} reps`
}

export function StatsScreen() {
  const workouts = useLiveQuery(() => db.workouts.orderBy('start').toArray(), [])
  const exercises = useLiveQuery(() => db.exercises.orderBy('name').toArray(), [])
  const exById = useMemo(() => exerciseMap(exercises), [exercises])
  const finished = useMemo(() => (workouts ?? []).filter((w) => w.end), [workouts])
  const goal = getWeeklyGoal()

  const weekly = useMemo(() => {
    const now = weekStart(Date.now())
    const rows = Array.from({ length: 16 }, (_, i) => {
      // weekStart à chaque fois : une semaine ne fait pas toujours 7 × 24 h (changement d'heure)
      const ws = weekStart(now - (15 - i) * WEEK_MS + 12 * 3600 * 1000)
      return { ws, label: fmtDate(ws, { day: 'numeric', month: 'short' }), n: 0 }
    })
    for (const w of finished) {
      const r = rows.find((x) => x.ws === weekStart(w.start))
      if (r) r.n++
    }
    return rows
  }, [finished])

  const streak = useMemo(() => {
    // Semaines consécutives avec au moins une séance (la semaine en cours ne casse pas la série)
    const weeks = new Set(finished.map((w) => weekStart(w.start)))
    let ws = weekStart(Date.now())
    const prevWeek = (t: number) => weekStart(t - 24 * 3600 * 1000)
    if (!weeks.has(ws)) ws = prevWeek(ws)
    let n = 0
    while (weeks.has(ws)) {
      n++
      ws = prevWeek(ws)
    }
    return n
  }, [finished])

  const muscles = useMemo(() => {
    const since = Date.now() - 28 * 24 * 3600 * 1000
    const m = new Map<string, number>()
    for (const w of finished) {
      if (w.start < since) continue
      for (const e of w.entries) {
        const ex = exById.get(e.exerciseId)
        if (!ex) continue
        m.set(ex.muscle, (m.get(ex.muscle) ?? 0) + doneSets(ex.kind, e.sets).length)
      }
    }
    return [...m].map(([muscle, sets]) => ({ muscle, sets })).sort((a, b) => b.sets - a.sets)
  }, [finished, exById])

  const usedIds = useMemo(() => {
    const s = new Set<number>()
    for (const w of finished) for (const e of w.entries) s.add(e.exerciseId)
    return s
  }, [finished])
  const [exId, setExId] = useState<number | null>(null)
  const selectedId = exId ?? [...usedIds][0] ?? null
  const selected = selectedId !== null ? exById.get(selectedId) : undefined

  const progression = useMemo(() => {
    if (!selected) return []
    return finished
      .map((w) => {
        const e = w.entries.find((x) => x.exerciseId === selected.id)
        if (!e) return null
        const sets = doneSets(selected.kind, e.sets)
        const v = sessionMetric(selected.kind, sets)
        if (v === undefined) return null
        return { date: w.start, label: fmtDate(w.start, { day: 'numeric', month: 'short' }), v, sets }
      })
      .filter((x) => x !== null)
  }, [finished, selected])

  const records = useMemo(() => {
    if (!selected || progression.length === 0) return null
    const allSets = progression.flatMap((p) => p.sets)
    const bestSet = allSets.reduce((a, s) => (setScore(selected.kind, s) > setScore(selected.kind, a) ? s : a))
    const bestSession = progression.reduce((a, p) => (p.v > a.v ? p : a))
    const first = progression[0]
    const last = progression[progression.length - 1]
    return { bestSet, bestSession, first, last }
  }, [selected, progression])

  if (!workouts || !exercises) return null

  const thisWeek = weekly[weekly.length - 1].n
  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)
  const thisMonth = finished.filter((w) => w.start >= monthStart.getTime()).length
  const totalSets = finished.reduce((n, w) => n + workoutSetCount(w, exById), 0)

  if (finished.length === 0) {
    return (
      <>
        <h1 className="page-title">Stats</h1>
        <div className="empty">Les stats apparaîtront après ta première séance terminée.</div>
      </>
    )
  }

  return (
    <>
      <h1 className="page-title">Stats</h1>
      <div className="tiles">
        <div className="tile">
          <div className="v">
            {thisWeek}
            <span className="muted" style={{ fontSize: 16 }}> / {goal}</span>
          </div>
          <div className="l">séances cette semaine</div>
        </div>
        <div className="tile">
          <div className="v">{streak}</div>
          <div className="l">semaine{streak > 1 ? 's' : ''} d'affilée</div>
        </div>
        <div className="tile">
          <div className="v">{thisMonth}</div>
          <div className="l">séances ce mois-ci</div>
        </div>
        <div className="tile">
          <div className="v">{fmtNum(totalSets, 0)}</div>
          <div className="l">séries au total ({finished.length} séances)</div>
        </div>
      </div>

      <div className="section-title">Séances par semaine</div>
      <div className="card">
        <div className="chart-box">
          <ResponsiveContainer>
            <BarChart data={weekly} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} interval={3} />
              <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} domain={[0, Math.max(goal, 1)]} />
              <ReferenceLine y={goal} stroke="#9aa1ad" strokeDasharray="4 4" />
              <Tooltip
                cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                content={<ChartTooltip fmt={(v, l) => `Semaine du ${l} : ${v} séance${v > 1 ? 's' : ''}`} />}
              />
              <Bar isAnimationActive={false} dataKey="n" fill={ACCENT} radius={[4, 4, 0, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="small muted">Ligne pointillée : objectif de {goal} séances</div>
      </div>

      {muscles.length > 0 && (
        <>
          <div className="section-title">Séries par groupe musculaire · 4 semaines</div>
          <div className="card">
            <div style={{ width: '100%', height: muscles.length * 32 + 16 }}>
              <ResponsiveContainer>
                <BarChart data={muscles} layout="vertical" margin={{ top: 0, right: 30, left: 0, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="muscle" tick={{ ...AXIS, fill: '#9aa1ad' }} tickLine={false} axisLine={false} width={80} />
                  <Tooltip
                    cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                    content={<ChartTooltip fmt={(v, l) => `${l} : ${v} séries`} />}
                  />
                  <Bar
                    isAnimationActive={false}
                    dataKey="sets"
                    fill={ACCENT}
                    radius={[0, 4, 4, 0]}
                    maxBarSize={18}
                    label={{ position: 'right', fill: '#9aa1ad', fontSize: 12 }}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}

      <div className="section-title">Progression par exercice</div>
      <div className="card">
        <select
          className="input"
          value={selectedId ?? ''}
          onChange={(e) => setExId(Number(e.target.value))}
        >
          {exercises
            .filter((e) => usedIds.has(e.id!))
            .map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
        </select>
        {selected && (
          <>
            <div className="small muted" style={{ marginTop: 10 }}>
              {METRIC_LABEL[selected.kind]}
            </div>
            {progression.length > 1 ? (
              <div className="chart-box">
                <ResponsiveContainer>
                  <LineChart data={progression} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={GRID} />
                    <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
                    <YAxis
                      tick={AXIS}
                      tickLine={false}
                      axisLine={false}
                      domain={['auto', 'auto']}
                      tickFormatter={(v: number) => (selected.kind === 'time' ? fmtDuration(v) : fmtNum(v, 1))}
                    />
                    <Tooltip
                      cursor={{ stroke: '#9aa1ad', strokeDasharray: '3 3' }}
                      content={<ChartTooltip fmt={(v, l) => `${l} : ${fmtMetric(selected.kind, v)}`} />}
                    />
                    <Line
                      isAnimationActive={false}
                      type="monotone"
                      dataKey="v"
                      stroke={ACCENT}
                      strokeWidth={2}
                      dot={{ r: 4, fill: ACCENT, stroke: '#181b21', strokeWidth: 2 }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="small muted" style={{ padding: '16px 0' }}>
                Il faut au moins 2 séances avec cet exercice pour tracer la courbe.
              </div>
            )}
            {records && (
              <div className="records">
                <div className="r">
                  <div className="v">{summarizeSets(selected.kind, [records.bestSet])}</div>
                  <div className="l">Meilleure série</div>
                </div>
                <div className="r">
                  <div className="v">{fmtMetric(selected.kind, records.bestSession.v)}</div>
                  <div className="l">Meilleure séance ({fmtDate(records.bestSession.date, { day: 'numeric', month: 'short' })})</div>
                </div>
                {progression.length > 1 && (
                  <div className="r" style={{ gridColumn: '1 / -1' }}>
                    <div className="v">
                      {records.last.v >= records.first.v ? '+' : ''}
                      {fmtNum(((records.last.v - records.first.v) / (records.first.v || 1)) * 100, 0)} %
                    </div>
                    <div className="l">
                      Évolution depuis ta 1ʳᵉ séance ({fmtDate(records.first.date, { day: 'numeric', month: 'short' })})
                    </div>
                  </div>
                )}
              </div>
            )}
            <details className="table-toggle">
              <summary>Voir le détail des séances</summary>
              <table className="data">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Séries</th>
                  </tr>
                </thead>
                <tbody>
                  {[...progression].reverse().map((p) => (
                    <tr key={p.date}>
                      <td>{p.label}</td>
                      <td>{summarizeSets(selected.kind, p.sets)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </>
        )}
      </div>
    </>
  )
}
