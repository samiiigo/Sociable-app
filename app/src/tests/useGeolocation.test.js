import { act, renderHook } from '@testing-library/react'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { useGeolocation } from '../hooks/useGeolocation'

describe('useGeolocation', () => {
  let getCurrentPosition

  beforeEach(() => {
    getCurrentPosition = vi.fn()
    vi.stubGlobal('navigator', {
      geolocation: { getCurrentPosition },
    })
    vi.stubGlobal('isSecureContext', true)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('does not request location on initial render', () => {
    renderHook(() => useGeolocation())

    expect(getCurrentPosition).not.toHaveBeenCalled()
  })

  it('shows the explanation before requesting browser location', () => {
    const { result } = renderHook(() => useGeolocation())

    act(() => result.current.explain())

    expect(result.current.status).toBe('explaining')
    expect(getCurrentPosition).not.toHaveBeenCalled()

    act(() => result.current.continueRequest())

    expect(result.current.status).toBe('requesting')
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
  })

  it('stores a valid location after permission is granted', () => {
    getCurrentPosition.mockImplementationOnce((success) => {
      success({
        coords: {
          latitude: 29.8833,
          longitude: -97.9414,
        },
      })
    })

    const { result } = renderHook(() => useGeolocation())

    act(() => result.current.explain())
    act(() => result.current.continueRequest())

    expect(result.current.status).toBe('success')
    expect(result.current.consent).toBe('granted')
    expect(result.current.coordinates).toEqual({
      latitude: 29.8833,
      longitude: -97.9414,
    })
  })

  it('handles denied browser permission', () => {
    getCurrentPosition.mockImplementationOnce((success, failure) => {
      failure({ code: 1 })
    })

    const { result } = renderHook(() => useGeolocation())

    act(() => result.current.explain())
    act(() => result.current.continueRequest())

    expect(result.current.status).toBe('denied')
    expect(result.current.consent).toBe('denied')
    expect(result.current.coordinates).toBeNull()
  })

  it('handles timeout errors', () => {
    getCurrentPosition.mockImplementationOnce((success, failure) => {
      failure({ code: 3 })
    })

    const { result } = renderHook(() => useGeolocation())

    act(() => result.current.explain())
    act(() => result.current.continueRequest())

    expect(result.current.status).toBe('timeout')
    expect(result.current.coordinates).toBeNull()
  })

  it('handles unavailable geolocation APIs', () => {
    vi.stubGlobal('navigator', {})

    const { result } = renderHook(() => useGeolocation())

    act(() => result.current.explain())
    act(() => result.current.continueRequest())

    expect(result.current.status).toBe('unavailable')
    expect(result.current.consent).toBe('unavailable')
  })

  it('rejects invalid coordinates', () => {
    getCurrentPosition.mockImplementationOnce((success) => {
      success({
        coords: {
          latitude: 999,
          longitude: -97.9414,
        },
      })
    })

    const { result } = renderHook(() => useGeolocation())

    act(() => result.current.explain())
    act(() => result.current.continueRequest())

    expect(result.current.status).toBe('error')
    expect(result.current.coordinates).toBeNull()
  })

  it('does not allow a late callback to restore location after Stop', () => {
    let resolveLocation

    getCurrentPosition.mockImplementationOnce((success) => {
      resolveLocation = success
    })

    const { result } = renderHook(() => useGeolocation())

    act(() => result.current.explain())
    act(() => result.current.continueRequest())
    act(() => result.current.stop())

    act(() => {
      resolveLocation({
        coords: {
          latitude: 29.8833,
          longitude: -97.9414,
        },
      })
    })

    expect(result.current.status).toBe('idle')
    expect(result.current.coordinates).toBeNull()
    expect(result.current.consent).toBe('not requested')
  })

  it('prevents duplicate requests while already requesting', () => {
    const { result } = renderHook(() => useGeolocation())

    act(() => result.current.explain())
    act(() => result.current.continueRequest())
    act(() => result.current.continueRequest())

    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
  })

  it('refreshes an existing location without clearing it first', () => {
    getCurrentPosition
      .mockImplementationOnce((success) => {
        success({
          coords: {
            latitude: 29.8833,
            longitude: -97.9414,
          },
        })
      })
      .mockImplementationOnce((success) => {
        success({
          coords: {
            latitude: 29.884,
            longitude: -97.942,
          },
        })
      })

    const { result } = renderHook(() => useGeolocation())

    act(() => result.current.explain())
    act(() => result.current.continueRequest())

    act(() => result.current.refresh())

    expect(getCurrentPosition).toHaveBeenCalledTimes(2)
    expect(result.current.coordinates).toEqual({
      latitude: 29.884,
      longitude: -97.942,
    })
  })
})
