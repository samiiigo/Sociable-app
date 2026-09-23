import { useEffect, useState } from 'react'

const KEY = 'sociable-appearance'

/** Persists light/dark/system preference and applies the resolved theme to <html>. */
export function useAppearance() {
  const [appearance, setAppearanceState] = useState(
    () => localStorage.getItem(KEY) || 'system',
  )
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches,
  )

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e) => setSystemDark(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const resolved = appearance === 'system' ? (systemDark ? 'dark' : 'light') : appearance

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', resolved === 'dark')
    root.style.colorScheme = resolved
  }, [resolved])

  function setAppearance(value) {
    setAppearanceState(value)
    localStorage.setItem(KEY, value)
  }

  return { appearance, setAppearance }
}
