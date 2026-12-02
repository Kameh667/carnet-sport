import { useEffect, useRef, useState } from 'react'
import { fmtDuration, fmtNum, parseDuration, parseNum } from '../utils'

/** Champ numérique tolérant la virgule (clavier iOS français). */
export function NumField({
  value,
  onChange,
  placeholder,
  decimals = true,
  ariaLabel,
}: {
  value: number | undefined
  onChange: (v: number | undefined) => void
  placeholder?: string
  decimals?: boolean
  ariaLabel?: string
}) {
  const [text, setText] = useState(value === undefined ? '' : fmtNum(value, 2))
  const focused = useRef(false)

  useEffect(() => {
    if (!focused.current) setText(value === undefined ? '' : fmtNum(value, 2))
  }, [value])

  return (
    <input
      className="input"
      inputMode={decimals ? 'decimal' : 'numeric'}
      value={text}
      placeholder={placeholder}
      aria-label={ariaLabel}
      onFocus={(e) => {
        focused.current = true
        e.target.select()
      }}
      onBlur={() => {
        focused.current = false
        setText(value === undefined ? '' : fmtNum(value, 2))
      }}
      onChange={(e) => {
        setText(e.target.value)
        onChange(parseNum(e.target.value))
      }}
    />
  )
}

/** Durée saisie en "m:ss" ou en secondes. */
export function DurationField({
  value,
  onChange,
  placeholder,
  ariaLabel,
}: {
  value: number | undefined
  onChange: (v: number | undefined) => void
  placeholder?: string
  ariaLabel?: string
}) {
  const [text, setText] = useState(fmtDuration(value))
  const focused = useRef(false)

  useEffect(() => {
    if (!focused.current) setText(fmtDuration(value))
  }, [value])

  return (
    <input
      className="input"
      inputMode="decimal"
      value={text}
      placeholder={placeholder ?? 'm:ss'}
      aria-label={ariaLabel}
      onFocus={(e) => {
        focused.current = true
        e.target.select()
      }}
      onBlur={() => {
        focused.current = false
        setText(fmtDuration(value))
      }}
      onChange={(e) => {
        setText(e.target.value)
        onChange(parseDuration(e.target.value))
      }}
    />
  )
}
