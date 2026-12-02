import { useSyncExternalStore } from 'react'

/** Minuteur de repos global, conservé si l'appli est rechargée. */
interface RestState {
  endAt: number
  total: number
}

const KEY = 'rest-timer'
const SETTINGS_KEY = 'rest-seconds'

let state: RestState | null = load()
const listeners = new Set<() => void>()
let audio: AudioContext | null = null
let scheduled: OscillatorNode[] = []

function load(): RestState | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as RestState | null
    if (s && s.endAt > Date.now() - 60_000) return s
  } catch {
    /* ignore */
  }
  return null
}

function emit() {
  if (state) localStorage.setItem(KEY, JSON.stringify(state))
  else localStorage.removeItem(KEY)
  listeners.forEach((l) => l())
}

export function getDefaultRest(): number {
  const n = Number(localStorage.getItem(SETTINGS_KEY))
  return Number.isFinite(n) && n > 0 ? n : 60
}

export function setDefaultRest(sec: number) {
  localStorage.setItem(SETTINGS_KEY, String(sec))
}

export function soundEnabled(): boolean {
  return localStorage.getItem('rest-sound') !== 'off'
}

export function setSoundEnabled(on: boolean) {
  localStorage.setItem('rest-sound', on ? 'on' : 'off')
}

/** Doit être appelé pendant un geste utilisateur pour qu'iOS autorise le son. */
function unlockAudio() {
  if (!soundEnabled()) return
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume()
  } catch {
    audio = null
  }
}

function cancelBeep() {
  for (const o of scheduled) {
    try {
      o.stop()
    } catch {
      /* déjà arrêté */
    }
  }
  scheduled = []
}

function scheduleBeep() {
  cancelBeep()
  if (!audio || !state || !soundEnabled()) return
  const delay = Math.max(0, (state.endAt - Date.now()) / 1000)
  // Trois bips courts à la fin du repos
  for (let i = 0; i < 3; i++) {
    const t = audio.currentTime + delay + i * 0.25
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.frequency.value = i === 2 ? 1320 : 880
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.4, t + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.15)
    osc.connect(gain).connect(audio.destination)
    osc.start(t)
    osc.stop(t + 0.16)
    scheduled.push(osc)
  }
}

export const rest = {
  start(seconds = getDefaultRest()) {
    unlockAudio()
    state = { endAt: Date.now() + seconds * 1000, total: seconds }
    scheduleBeep()
    emit()
  },
  add(delta: number) {
    if (!state) return
    unlockAudio()
    const endAt = Math.max(Date.now(), state.endAt + delta * 1000)
    state = { endAt, total: Math.max(1, state.total + delta) }
    scheduleBeep()
    emit()
  },
  stop() {
    cancelBeep()
    state = null
    emit()
  },
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useRest(): RestState | null {
  return useSyncExternalStore(subscribe, () => state)
}
