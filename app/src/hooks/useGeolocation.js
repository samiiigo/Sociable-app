import { useCallback, useEffect, useRef, useState } from 'react'

const initialState = () => ({
  status: 'idle',
  consent: 'not requested',
  coordinates: null,
})

function validCoordinates(latitude, longitude) {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  )
}

export function useGeolocation() {
  const [state, setState] = useState(initialState)
  const stateRef = useRef(state)
  const mountedRef = useRef(false)
  const requestIdRef = useRef(0)

  // Keep click handlers synchronized before React renders again.
  const update = useCallback((nextState) => {
    stateRef.current = nextState
    setState(nextState)
  }, [])

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
      requestIdRef.current += 1
      stateRef.current = initialState()
    }
  }, [])

  // Used by "Use my location" and "Try again".
  const explain = useCallback(() => {
    if (!mountedRef.current) return

    const { status } = stateRef.current
    if (status === 'requesting' || status === 'success') return

    update({
      ...stateRef.current,
      status: 'explaining',
    })
  }, [update])

  // Used by "Not now"; never requests browser location.
  const decline = useCallback(() => {
    if (!mountedRef.current) return
    if (stateRef.current.status !== 'explaining') return

    update({
      ...initialState(),
      consent: 'declined',
    })
  }, [update])

  const requestLocation = useCallback((isRefresh) => {
    if (!mountedRef.current) return

    const current = stateRef.current

    // Only Continue or a refresh after success can start a request.
    // These checks also prevent duplicate requests.
    if (isRefresh && current.status !== 'success') return
    if (!isRefresh && current.status !== 'explaining') return

    const requestId = ++requestIdRef.current

    if (!window.isSecureContext || !navigator.geolocation) {
      update({
        status: 'unavailable',
        consent: 'unavailable',
        coordinates: null,
      })
      return
    }

    update({
      ...current,
      status: 'requesting',
      consent: 'requested',
    })

    const isCurrentRequest = () => (
      mountedRef.current &&
      requestIdRef.current === requestId &&
      stateRef.current.status === 'requesting'
    )

    const fail = (error) => {
      if (!isCurrentRequest()) return

      const denied = error?.code === 1
      const timedOut = error?.code === 3

      update({
        status: denied ? 'denied' : timedOut ? 'timeout' : 'error',
        consent: denied ? 'denied' : 'requested',
        // Denial removes the previous fix. A temporary refresh
        // failure retains the last known fix.
        coordinates: denied ? null : current.coordinates,
      })
    }

    try {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (!isCurrentRequest()) return

          const { latitude, longitude } = position?.coords ?? {}

          if (!validCoordinates(latitude, longitude)) {
            fail()
            return
          }

          update({
            status: 'success',
            consent: 'granted',
            coordinates: { latitude, longitude },
          })
        },
        fail,
        {
          timeout: 10_000,
          maximumAge: 0,
          enableHighAccuracy: false,
        },
      )
    } catch {
      fail()
    }
  }, [update])

  const continueRequest = useCallback(() => {
    requestLocation(false)
  }, [requestLocation])

  const refresh = useCallback(() => {
    requestLocation(true)
  }, [requestLocation])

  const stop = useCallback(() => {
    if (!mountedRef.current) return

    // Browser location requests cannot be cancelled, so ignore
    // any callbacks that arrive after the user stops.
    requestIdRef.current += 1
    update(initialState())
  }, [update])

  return {
    ...state,
    explain,
    decline,
    continueRequest,
    refresh,
    stop,
  }
}