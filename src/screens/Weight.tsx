import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { db } from '../db'
import { NumField } from '../components/fields'
import { HealthImport } from '../components/HealthImport'
import { fmtDate, fmtNum } from '../utils'
import { ACCENT, AXIS, ChartTooltip, GRID } from './Stats'

function todayInput(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function WeightScreen() {
  const weights = useLiveQuery(() => db.weights.orderBy('date').toArray(), [])
  const [date, setDate] = useState(todayInput())
  const [kg, setKg] = useState<number | undefined>()

  if (!weights) return null

  const add = async () => {
    if (!kg || kg < 20 || kg > 300) return
    const ts = new Date(`${date}T08:00`).getTime()
    // Une seule pesée par jour : on remplace si elle existe
    const same = weights.find((w) => fmtDate(w.date, { dateStyle: 'short' }) === fmtDate(ts, { dateStyle: 'short' }))
    if (same) await db.weights.update(same.id!, { kg })
    else await db.weights.add({ date: ts, kg })
    setKg(undefined)
  }

  const first = weights[0]
  const last = weights[weights.length - 1]
  const fourWeeksAgo = Date.now() - 28 * 24 * 3600 * 1000
  const ref4 = [...weights].reverse().find((w) => w.date <= fourWeeksAgo)
  const data = weights.map((w) => ({
    label: fmtDate(w.date, { day: 'numeric', month: 'short' }),
    kg: w.kg,
  }))
  const sign = (n: number) => (n > 0 ? '+' : '') + fmtNum(n, 1)

  return (
    <>
      <h1 className="page-title">Poids</h1>
      <div className="card">
        <div className="small muted" style={{ marginBottom: 8 }}>
          1 pesée par semaine, même jour, à jeun.
        </div>
        <div className="row">
          <input
            className="input"
            type="date"
            value={date}
            max={todayInput()}
            onChange={(e) => setDate(e.target.value)}
            style={{ flex: 1.3 }}
          />
          <div style={{ flex: 1 }}>
            <NumField value={kg} onChange={setKg} placeholder="kg" ariaLabel="Poids en kg" />
          </div>
          <button className="btn primary" onClick={add} disabled={!kg}>
            OK
          </button>
        </div>
      </div>

      <HealthImport />

      {weights.length > 0 && (
        <>
          <div className="tiles" style={{ marginTop: 12 }}>
            <div className="tile">
              <div className="v">{fmtNum(last.kg, 1)}</div>
              <div className="l">kg · dernière pesée</div>
            </div>
            <div className="tile">
              <div className="v">{sign(last.kg - first.kg)}</div>
              <div className="l">kg depuis le {fmtDate(first.date, { day: 'numeric', month: 'short' })}</div>
            </div>
            {ref4 && (
              <div className="tile" style={{ gridColumn: '1 / -1' }}>
                <div className="v">{sign(last.kg - ref4.kg)}</div>
                <div className="l">kg sur les 4 dernières semaines</div>
              </div>
            )}
          </div>

          {weights.length > 1 && (
            <div className="card" style={{ marginTop: 12 }}>
              <div className="chart-box">
                <ResponsiveContainer>
                  <LineChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={GRID} />
                    <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
                    <YAxis
                      tick={AXIS}
                      tickLine={false}
                      axisLine={false}
                      domain={[(min: number) => Math.floor(min - 1), (max: number) => Math.ceil(max + 1)]}
                    />
                    <Tooltip
                      cursor={{ stroke: '#9aa1ad', strokeDasharray: '3 3' }}
                      content={<ChartTooltip fmt={(v, l) => `${l} : ${fmtNum(v, 1)} kg`} />}
                    />
                    <Line
                      isAnimationActive={false}
                      type="monotone"
                      dataKey="kg"
                      stroke={ACCENT}
                      strokeWidth={2}
                      dot={{ r: 4, fill: ACCENT, stroke: '#181b21', strokeWidth: 2 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="section-title">Pesées</div>
          <div className="card" style={{ padding: '0 14px' }}>
            {[...weights].reverse().map((w, i, arr) => {
              const prev = arr[i + 1]
              return (
                <div key={w.id} className="list-item">
                  <span className="grow">{fmtDate(w.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  <span style={{ fontWeight: 600 }}>{fmtNum(w.kg, 1)} kg</span>
                  <span className="small muted" style={{ width: 48, textAlign: 'right' }}>
                    {prev ? sign(w.kg - prev.kg) : ''}
                  </span>
                  <button
                    className="icon-btn"
                    aria-label="Supprimer la pesée"
                    onClick={() => confirm('Supprimer cette pesée ?') && db.weights.delete(w.id!)}
                  >
                    ×
                  </button>
                </div>
              )
            })}
          </div>
        </>
      )}
    </>
  )
}
