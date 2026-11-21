import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useMatch,
  useNavigate,
  useOutletContext,
  useParams,
  useSearchParams,
} from 'react-router'
import { Sidebar } from './components/Sidebar'
import { BottomNav } from './components/BottomNav'
import { Header } from './components/Header'
import { EventList } from './components/events/EventList'
import { EventDetails } from './components/events/EventDetails'
import { GroupList } from './components/groups/GroupList'
import { GroupDetail } from './components/groups/GroupDetail'
import { SettingsPage } from './components/settings/SettingsPage'
import { ProfilePage } from './components/profile/ProfilePage'
import { NotFound } from './components/NotFound'
import { getEvents } from './services/eventService'
import { leaveEventGroup, deleteEventGroup } from './services/eventGroupService'
import { logout } from './services/authService'
import { notifySessionEnded } from './lib/authSession'
import {
  EVENT_CACHE_REFRESH_MS,
  readEventCache,
  writeEventCache,
} from '@/lib/eventCache'
import { getSettings } from '@/lib/settings'
import { eventListPath, eventPath } from '@/lib/eventRoutes'
import { filterEvents, toggleEventFilter } from '@/lib/eventSearch'
import { delayUntil, isEventOver, nextEventBoundary } from '@/lib/eventTime'
import { DEFAULT_PROFILE } from '@/lib/profile'
import { getProfile } from './services/profileService'
import { useEventRsvp } from './hooks/useEventRsvp'
import { useRsvpCounts } from './hooks/useRsvpCounts'
import { useMyGroups } from './hooks/useMyGroups'
import { useGroupMembers } from './hooks/useGroupMembers'
import { useGeolocation } from './hooks/useGeolocation'
import { getMyRsvps } from './services/rsvpService'

// Load Leaflet and its styles only when the map route is opened.
const MapView = lazy(() => import('./components/map/MapView').then(
  (module) => ({ default: module.MapView }),
))

function groupPath(id) {
  return `/groups/${encodeURIComponent(id)}`
}

/** Keep a non-empty search on the path as `?search=`. */
function withSearch(path, search) {
  const value = typeof search === 'string' ? search : ''
  if (!value.trim()) return path
  const [pathname, query = ''] = path.split('?')
  const params = new URLSearchParams(query)
  params.set('search', value)
  return `${pathname}?${params.toString()}`
}

function RedirectToEvents() {
  const [params] = useSearchParams()
  return <Navigate to={withSearch('/events', params.get('search') ?? '')} replace />
}

export default function AuthenticatedApp() {
  return (
    <Routes>
        <Route element={<AppShell />}>
          <Route index element={<RedirectToEvents />} />
          <Route path="events/:pageNumber/:eventId" element={<EventsRoute />} />
          <Route path="events/:eventId?" element={<EventsRoute />} />
          <Route path="map" element={<MapRoute />} />
          <Route path="groups/:groupId?" element={<GroupsRoute />} />
          <Route path="profile/edit?" element={<ProfileRoute />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
    </Routes>
  )
}

function MapRoute() {
  const { geolocation, mapSession } = useOutletContext()

  return (
    <Suspense fallback={
      <div role="status" className="flex flex-1 items-center justify-center p-6 text-muted">
        Loading map…
      </div>
    }>
      <MapView geolocation={geolocation} mapSession={mapSession} />
    </Suspense>
  )
}

function AppShell() {
  // Keep the last fix across child-route navigation, until this shell unmounts.
  const geolocation = useGeolocation()
  const mapSession = useRef(null)
  useEffect(() => {
    if (!geolocation.coordinates && mapSession.current) {
      mapSession.current.lastFix = null
    }
  }, [geolocation.coordinates])
  const navigate = useNavigate()
  const location = useLocation()
  const lastEventPage = useRef(1)
  const previousPath = useRef(location.pathname)
  useEffect(() => {
    const page = Number(new URLSearchParams(location.search).get('page'))
    if (location.pathname === '/events' && Number.isSafeInteger(page) && page > 0) {
      lastEventPage.current = page
    } else if (location.pathname === '/events' && previousPath.current === '/map' && lastEventPage.current > 1) {
      navigate(eventListPath(lastEventPage.current), { replace: true })
    }
    previousPath.current = location.pathname
  }, [location.pathname, location.search, navigate])
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [searchParams, setSearchParams] = useSearchParams()
  const eventMatch = useMatch('/events/:eventId')
  const groupMatch = useMatch('/groups/:groupId')
  const onEvents =
    location.pathname === '/events' || location.pathname.startsWith('/events/')
  const onGroups =
    location.pathname === '/groups' || location.pathname.startsWith('/groups/')
  const urlSearch = searchParams.get('search') ?? ''
  const searchQuery = onEvents ? urlSearch : ''
  const groupQuery = onGroups ? urlSearch : ''
  const [activeFilters, setActiveFilters] = useState([])
  const [settings, setSettings] = useState(getSettings)
  useEffect(() => {
    const syncSettings = () => setSettings(getSettings())
    window.addEventListener('sociable:settings-changed', syncSettings)
    window.addEventListener('storage', syncSettings)
    return () => {
      window.removeEventListener('sociable:settings-changed', syncSettings)
      window.removeEventListener('storage', syncSettings)
    }
  }, [])
  const [eventSort, setEventSort] = useState('upcoming')
  const [groupSort, setGroupSort] = useState('active')
  const cacheSeed = useRef(undefined)
  if (cacheSeed.current === undefined) {
    const cache = readEventCache()
    cacheSeed.current = cache?.events.length
      ? { events: cache.events, savedAt: cache.savedAt }
      : null
  }
  const [events, setEvents] = useState(() => cacheSeed.current?.events ?? [])
  const { counts: rsvpCounts, updateCount: updateRsvpCount } = useRsvpCounts(events)
  const [savedAt, setSavedAt] = useState(() => cacheSeed.current?.savedAt ?? null)
  const [fetchStatus, setFetchStatus] = useState(() =>
    cacheSeed.current ? 'refreshing' : 'loading',
  )
  const [loadError, setLoadError] = useState(null)
  const [now, setNow] = useState(() => Date.now())
  const [profile, setProfile] = useState(() => DEFAULT_PROFILE)
  useEffect(() => {
    let cancelled = false
    getProfile().then((loaded) => {
      if (!cancelled) setProfile(loaded)
    }).catch(() => {
      // The profile page provides an error message and retry if loading fails.
    })
    return () => { cancelled = true }
  }, [])

  const abortRef = useRef(null)
  const eventsRef = useRef(events)
  const savedAtRef = useRef(savedAt)
  eventsRef.current = events
  savedAtRef.current = savedAt

  /** Confirmed group summaries and RSVP IDs from the API. */
  const {
    groups,
    setGroups,
    loading: groupsLoading,
    error: groupsError,
    refreshGroups,
  } = useMyGroups()
  const [rsvpEventIds, setRsvpEventIds] = useState(() => new Set())

  useEffect(() => {
    const controller = new AbortController()
    getMyRsvps({ signal: controller.signal })
      .then((eventIds) => {
        if (!controller.signal.aborted) setRsvpEventIds(new Set(eventIds))
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])

  const refreshEvents = useCallback(() => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setFetchStatus(eventsRef.current.length > 0 ? 'refreshing' : 'loading')
    setLoadError(null)

    getEvents({ signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return
        const saved = writeEventCache(data)
        setEvents(data)
        setSavedAt(saved?.savedAt ?? new Date().toISOString())
        setFetchStatus('fresh')
        setLoadError(null)
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === 'AbortError') return
        const cache = readEventCache()
        const message = err instanceof Error ? err.message : 'Could not load events'
        const savedEvents = cache?.events?.length ? cache.events : eventsRef.current
        const whenSaved = cache?.savedAt ?? savedAtRef.current
        if (savedEvents.length > 0) {
          setEvents(savedEvents)
          setSavedAt(whenSaved)
          setFetchStatus('cached')
          setLoadError(message)
          return
        }
        setFetchStatus('error')
        setLoadError(message)
      })
  }, [])

  useEffect(() => {
    refreshEvents()
    const timer = setInterval(refreshEvents, EVENT_CACHE_REFRESH_MS)
    return () => {
      clearInterval(timer)
      abortRef.current?.abort()
    }
  }, [refreshEvents])

  useEffect(() => {
    const next = nextEventBoundary(events, now)
    if (next == null) return undefined
    const timer = setTimeout(() => setNow(Date.now()), delayUntil(next))
    return () => clearTimeout(timer)
  }, [events, now])

  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === 'visible') setNow(Date.now())
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  const liveEvents = useMemo(
    () => events.filter((event) => settings.showPastEvents || !isEventOver(event, now)),
    [events, now, settings.showPastEvents],
  )
  const filteredEvents = useMemo(
    () => filterEvents(liveEvents, { query: searchQuery, filters: activeFilters, sort: eventSort, now, showPastEvents: settings.showPastEvents }),
    [liveEvents, searchQuery, activeFilters, eventSort, now, settings.showPastEvents],
  )

  function toggleFilter(label) {
    setActiveFilters((current) => toggleEventFilter(current, label))
  }

  function writeSearch(search, { replace = false } = {}) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (search && search.trim()) next.set('search', search)
        else next.delete('search')
        return next
      },
      { replace },
    )
  }

  function clearEventFilters() {
    setActiveFilters([])
    writeSearch('')
  }

  function clearGroupSearch() {
    writeSearch('', { replace: true })
  }

  function openSearch(path, value) {
    const target = withSearch(path, value)
    const currentSearch = new URLSearchParams(location.search).get('search') ?? ''
    if (location.pathname !== path || currentSearch !== value) navigate(target)
  }

  /**
   * Enter / history click. The query stays on the section you are in:
   * groups → `/groups?search=`, events → `/events?search=`.
   * Map search is not implemented, so a search from the map opens Events.
   */
  function handleSearchSubmit(query) {
    const value = query.trim()
    if (onGroups) {
      const groupId = groupMatch?.params.groupId
      openSearch(groupId ? groupPath(groupId) : '/groups', value)
      return
    }
    const eventId = value && eventMatch?.params.eventId
    openSearch(eventId ? eventPath(eventId) : '/events', value)
  }

  /** Dropdown event click: apply the query and open that event. */
  function handleSearchSelectEvent(event, query) {
    navigate(withSearch(eventPath(event.id), query ?? ''))
  }

  /** Dropdown group click: apply the query and open that group. */
  function handleSearchSelectGroup(group, query) {
    navigate(withSearch(groupPath(group.id), query ?? ''))
  }

  async function handleLogout() {
  if (isLoggingOut) return

  setIsLoggingOut(true)
  setLogoutError('')

  try {
    await logout()
    abortRef.current?.abort()
    notifySessionEnded()
    navigate('/login', { replace: true })
  } catch {
    setLogoutError('Could not confirm logout. Please try again.')
    setIsLoggingOut(false)
  }
}

  return (
    <div className="relative flex h-dvh w-full min-w-[320px] overflow-hidden bg-[var(--color-bg)]">
      <Sidebar />

      <Header
        searchQuery={onGroups ? groupQuery : searchQuery}
        searchMode={onGroups ? 'groups' : 'events'}
        groups={onGroups ? groups : []}
        events={onGroups ? [] : liveEvents}
        showPastEvents={settings.showPastEvents}
        placeholder={onGroups ? 'Search groups...' : 'Search events...'}
        profile={profile}
        onSearchSubmit={handleSearchSubmit}
        onSearchSelectEvent={handleSearchSelectEvent}
        onSearchSelectGroup={handleSearchSelectGroup}
        onOpenProfile={() => navigate('/profile')}
        onOpenSettings={() => navigate('/settings')}
        onLogout={handleLogout}
        isLoggingOut={isLoggingOut}
        logoutError={logoutError}
      />

      <div
        className={[
          'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--color-bg)]',
          'pt-[calc(4rem+env(safe-area-inset-top,0px))]',
          'shell:pl-20',
          'pb-[calc(4rem+env(safe-area-inset-bottom,0px))] shell:pb-0',
        ].join(' ')}
      >
        <div className="flex min-h-0 w-full min-w-0 flex-1 overflow-hidden">
          <Outlet
            context={{
              geolocation,
              mapSession,
              events,
              filteredEvents,
              liveEvents,
              settings,
              searchQuery,
              activeFilters,
              eventSort,
              setEventSort,
              toggleFilter,
              clearEventFilters,
              fetchStatus,
              savedAt,
              loadError,
              refreshEvents,
              now,
              groups,
              setGroups,
              groupsLoading,
              groupsError,
              refreshGroups,
              rsvpEventIds,
              rsvpCounts,
              updateRsvpCount,
              setRsvpEventIds,
              groupQuery,
              clearGroupSearch,
              groupSort,
              setGroupSort,
              profile,
              setProfile,
            }}
          />
        </div>
      </div>

      <BottomNav />
    </div>
  )
}

function EventsRoute() {
  const {
    events,
    filteredEvents,
    liveEvents,
    settings,
    searchQuery,
    activeFilters,
    eventSort,
    setEventSort,
    toggleFilter,
    clearEventFilters,
    fetchStatus,
    savedAt,
    loadError,
    refreshEvents,
    now,
    groups,
    rsvpEventIds,
    setRsvpEventIds,
    setGroups,
    rsvpCounts,
    updateRsvpCount,
  } = useOutletContext()
  const { eventId, pageNumber: routePage } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [pageParams] = useSearchParams()
  const isPageRoute = !routePage && /^\d+$/.test(eventId ?? '')
  const selectedId = isPageRoute ? null : eventId ?? null
  const rawPage = Number(routePage ?? (isPageRoute ? eventId
    : selectedId ? location.state?.eventListPage ?? pageParams.get('page') ?? 1
      : pageParams.get('page') ?? 1))
  const pageNumber = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1
  const listPath = eventListPath(pageNumber)
  const changePage = useCallback((nextPage, options) => {
    if (options?.replace && selectedId) {
      navigate(withSearch(eventPath(selectedId), searchQuery), {
        ...options, state: { eventListPage: nextPage },
      })
    } else navigate(withSearch(eventListPath(nextPage), searchQuery), options)
  }, [navigate, searchQuery, selectedId])
  // Keep links from the earlier route format usable.
  useEffect(() => {
    if (routePage || isPageRoute || (selectedId && pageParams.has('page'))) {
      const path = selectedId ? eventPath(selectedId) : listPath
      navigate(withSearch(path, searchQuery), {
        replace: true, state: selectedId ? { eventListPage: pageNumber } : null,
      })
    }
  }, [selectedId, routePage, isPageRoute, pageNumber, listPath, pageParams, searchQuery, navigate])
  const selectedFromList = events.find((event) => event.id === selectedId) ?? null
  const selectedEvent =
    selectedFromList && (settings.showPastEvents || !isEventOver(selectedFromList, now)) ? selectedFromList : null

  const groupLabelsByEventId = useMemo(() => {
    const labels = {}
    for (const g of groups) {
      if (g.viewer_membership && g.event_id) labels[g.event_id] = g.name
    }
    return labels
  }, [groups])
  const rsvp = useEventRsvp(selectedEvent?.id ?? null, (id, going, total) => {
    updateRsvpCount(id, total)
    if (!going) setGroups((previous) => previous.filter((group) => group.event_id !== id))
    setRsvpEventIds((previous) => {
      const next = new Set(previous)
      if (going) next.add(id)
      else next.delete(id)
      return next
    })
  })
  const viewerRsvp = rsvp.ready && rsvp.eventId === selectedEvent?.id && rsvp.going
  const handleSelectEvent = useCallback(
    (id) => navigate(withSearch(eventPath(id), searchQuery), { state: { eventListPage: pageNumber } }),
    [navigate, searchQuery, pageNumber],
  )

  useEffect(() => {
    if (!settings.showPastEvents && selectedId && selectedFromList && isEventOver(selectedFromList, now)) {
      navigate(withSearch(listPath, searchQuery), { replace: true })
    }
  }, [navigate, now, searchQuery, selectedFromList, selectedId, settings.showPastEvents, listPath])

  return (
    <>
      <EventList
        events={filteredEvents}
        totalCount={liveEvents.length}
        searchQuery={searchQuery}
        selectedId={selectedId}
        onSelect={handleSelectEvent}
        pageNumber={pageNumber}
        onPageChange={changePage}
        activeFilters={activeFilters}
        onFilter={toggleFilter}
        sort={eventSort}
        onSort={setEventSort}
        onClearFilters={clearEventFilters}
        onExploreMap={() => navigate('/map')}
        fetchStatus={fetchStatus}
        savedAt={savedAt}
        loadError={loadError}
        onRefresh={refreshEvents}
        groupLabelsByEventId={groupLabelsByEventId}
        rsvpEventIds={rsvpEventIds}
        rsvpCounts={rsvpCounts}
        now={now}
        className={selectedId ? 'max-shell:hidden' : undefined}
      />
      <EventDetails
        event={selectedEvent}
        viewerRsvp={viewerRsvp}
        rsvp={rsvp}
        onGroupMembershipChange={(group, { open = false } = {}) => {
          setGroups((previous) => group
            ? [group, ...previous.filter((item) => item.event_id !== group.event_id)]
            : previous.filter((item) => item.event_id !== selectedEvent?.id))
          if (group && open) navigate(groupPath(group.id))
        }}
        onOpenGroup={(groupId) => navigate(groupPath(groupId))}
        onExploreMap={() => navigate(selectedEvent?.id ? `/map?event=${encodeURIComponent(selectedEvent.id)}` : '/map')}
        onBack={() => navigate(withSearch(listPath, searchQuery))}
        onRsvp={rsvp.toggle}
        className={selectedId ? undefined : 'max-shell:hidden'}
      />
    </>
  )
}

function GroupsRoute() {
  const {
    events,
    groups,
    groupQuery,
    clearGroupSearch,
    groupSort,
    setGroupSort,
    setGroups,
    groupsLoading,
    groupsError,
    refreshGroups,
  } = useOutletContext()
  const { groupId } = useParams()
  const navigate = useNavigate()
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  async function removeGroup(group, action) {
    if (!group || pending.current || groupsLoading) return
    pending.current = true
    setBusy(true)
    setActionError('')
    try {
      await action(group.id)
      // Both leaving and deleting remove this group from the viewer's list.
      setGroups((previous) => previous.filter((item) => item.id !== group.id))
      if (mounted.current) navigate(withSearch('/groups', groupQuery))
    } catch (failure) {
      if (mounted.current) setActionError(failure.message)
    } finally {
      pending.current = false
      if (mounted.current) setBusy(false)
    }
  }
  const selectedId = groupId ?? null
  const selectedGroup = groups.find((group) => group.id === selectedId) ?? null
  const {
    members,
    loading: membersLoading,
    error: membersError,
    refreshMembers,
  } = useGroupMembers(selectedGroup?.id ?? null)
  const error = actionError || groupsError
  const linkedEvent =
    selectedGroup?.event ||
    events.find((e) => e.id === selectedGroup?.event_id) ||
    null
  const viewerRsvp = Boolean(selectedGroup?.viewer_membership)

  return (
    <>
      <GroupList
        groups={groups}
        loading={groupsLoading}
        error={error}
        busy={busy}
        events={events}
        query={groupQuery}
        sort={groupSort}
        onSort={setGroupSort}
        selectedId={selectedId}
        onSelect={(id) => {
          if (busy) return
          navigate(withSearch(groupPath(id), groupQuery))
        }}
        onClearSearch={clearGroupSearch}
        onExploreEvents={() => navigate('/events')}
        onRetry={() => {
          setActionError('')
          refreshGroups()
        }}
        className={selectedId ? 'max-shell:hidden' : undefined}
      />
      <GroupDetail
        group={selectedGroup}
        event={linkedEvent}
        members={members}
        membersLoading={membersLoading}
        membersError={membersError}
        onMembersRetry={refreshMembers}
        busy={busy || groupsLoading}
        error={error}
        loading={groupsLoading}
        missingGroup={Boolean(groupId)}
        viewerRsvp={viewerRsvp}
        viewerMembership={selectedGroup?.viewer_membership ?? null}
        onExploreMap={() => navigate('/map')}
        onBack={() => navigate(withSearch('/groups', groupQuery))}
        onOpenEvent={(event) => navigate(eventPath(event.id))}
        onLeave={(group) => removeGroup(group, leaveEventGroup)}
        onDelete={(group) => removeGroup(group, deleteEventGroup)}
        className={selectedId ? undefined : 'max-shell:hidden'}
      />
    </>
  )
}

  function ProfileRoute() {
    const { profile, setProfile } = useOutletContext()
    return <ProfilePage initialProfile={profile} onProfileChange={setProfile} />
  }

