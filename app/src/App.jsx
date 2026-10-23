import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
} from 'react-router'
import { Sidebar } from './components/Sidebar'
import { BottomNav } from './components/BottomNav'
import { Header } from './components/Header'
import { EventList } from './components/events/EventList'
import { EventDetails } from './components/events/EventDetails'
import { MapView } from './components/map/MapView'
import { GroupList } from './components/groups/GroupList'
import { GroupDetail } from './components/groups/GroupDetail'
import { SettingsPage } from './components/settings/SettingsPage'
import { ProfilePage } from './components/profile/ProfilePage'
import { getEvents } from './services/eventService'
import {
  EVENT_CACHE_REFRESH_MS,
  readEventCache,
  writeEventCache,
} from '@/lib/eventCache'
import { filterEvents, toggleEventFilter } from '@/lib/eventSearch'
import { delayUntil, isEventOver, nextEventBoundary } from '@/lib/eventTime'
import { getProfile } from '@/lib/profile'

function eventPath(id) {
  return `/events/${encodeURIComponent(id)}`
}

function groupPath(id) {
  return `/groups/${encodeURIComponent(id)}`
}

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Navigate to="/events" replace />} />
        <Route path="events/:eventId?" element={<EventsRoute />} />
        <Route path="map" element={<MapView />} />
        <Route path="groups/:groupId?" element={<GroupsRoute />} />
        <Route path="profile/edit?" element={<ProfileRoute />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/events" replace />} />
      </Route>
    </Routes>
  )
}

function AppShell() {
  const navigate = useNavigate()
  const location = useLocation()
  const eventMatch = useMatch('/events/:eventId')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeFilters, setActiveFilters] = useState([])
  const [eventSort, setEventSort] = useState('upcoming')
  const [groupQuery, setGroupQuery] = useState('')
  const [groupFilter, setGroupFilter] = useState(null)
  const cacheSeed = useRef(undefined)
  if (cacheSeed.current === undefined) {
    const cache = readEventCache()
    cacheSeed.current = cache?.events.length
      ? { events: cache.events, savedAt: cache.savedAt }
      : null
  }
  const [events, setEvents] = useState(() => cacheSeed.current?.events ?? [])
  const [savedAt, setSavedAt] = useState(() => cacheSeed.current?.savedAt ?? null)
  const [fetchStatus, setFetchStatus] = useState(() =>
    cacheSeed.current ? 'refreshing' : 'loading',
  )
  const [loadError, setLoadError] = useState(null)
  const [now, setNow] = useState(() => Date.now())
  const [profile, setProfile] = useState(() => getProfile())
  const abortRef = useRef(null)
  const eventsRef = useRef(events)
  const savedAtRef = useRef(savedAt)
  eventsRef.current = events
  savedAtRef.current = savedAt

  const groups = []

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
    () => events.filter((event) => !isEventOver(event, now)),
    [events, now],
  )
  const filteredEvents = useMemo(
    () => filterEvents(liveEvents, { query: searchQuery, filters: activeFilters, sort: eventSort, now }),
    [liveEvents, searchQuery, activeFilters, eventSort, now],
  )

  function toggleFilter(label) {
    setActiveFilters((current) => toggleEventFilter(current, label))
  }

  function clearEventFilters() {
    setSearchQuery('')
    setActiveFilters([])
  }

  function clearGroupFilters() {
    setGroupQuery('')
    setGroupFilter(null)
  }

  /** Enter / history click: filter the events list and open Events. */
  function handleSearchSubmit(query) {
    setSearchQuery(query)
    if (query && eventMatch) return
    if (location.pathname !== '/events') navigate('/events')
  }

  /** Dropdown event click: apply the query and open that event. */
  function handleSearchSelectEvent(event, query) {
    setSearchQuery(query ?? '')
    navigate(eventPath(event.id))
  }

  return (
    <div className="relative flex h-dvh w-full min-w-[320px] overflow-hidden bg-[var(--color-bg)]">
      <Sidebar />

      <Header
        searchQuery={searchQuery}
        events={liveEvents}
        profile={profile}
        onSearchSubmit={handleSearchSubmit}
        onSearchSelectEvent={handleSearchSelectEvent}
        onOpenProfile={() => navigate('/profile')}
        onOpenSettings={() => navigate('/settings')}
      />

      {/*
        Content shell:
        - <850: full width, bottom nav, master–detail
        - 850–1199 (shell): sidebar + list/details side by side (compact)
        - 1200+ (desktop): full multi-panel layout
        Fixed h-dvh + min-h-0 lets list and details scroll independently.
      */}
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
              events,
              filteredEvents,
              liveEvents,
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
              groupQuery,
              setGroupQuery,
              groupFilter,
              setGroupFilter,
              clearGroupFilters,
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
  } = useOutletContext()
  const { eventId } = useParams()
  const navigate = useNavigate()
  const selectedId = eventId ?? null
  const selectedFromList = events.find((event) => event.id === selectedId) ?? null
  const selectedEvent =
    selectedFromList && !isEventOver(selectedFromList, now) ? selectedFromList : null

  useEffect(() => {
    if (selectedId && selectedFromList && isEventOver(selectedFromList, now)) {
      navigate('/events', { replace: true })
    }
  }, [navigate, now, selectedFromList, selectedId])

  return (
    <>
      <EventList
        events={filteredEvents}
        totalCount={liveEvents.length}
        searchQuery={searchQuery}
        selectedId={selectedId}
        onSelect={(id) => navigate(eventPath(id))}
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
        className={selectedId ? 'max-shell:hidden' : undefined}
      />
      <EventDetails
        event={selectedEvent}
        onExploreMap={() => navigate('/map')}
        onBack={() => navigate('/events')}
        className={selectedId ? undefined : 'max-shell:hidden'}
      />
    </>
  )
}

function GroupsRoute() {
  const {
    groups,
    groupQuery,
    setGroupQuery,
    groupFilter,
    setGroupFilter,
    clearGroupFilters,
  } = useOutletContext()
  const { groupId } = useParams()
  const navigate = useNavigate()
  const selectedId = groupId ?? null
  const selectedGroup = groups.find((group) => group.id === selectedId) ?? null

  return (
    <>
      <GroupList
        groups={groups}
        query={groupQuery}
        onQuery={setGroupQuery}
        selectedId={selectedId}
        onSelect={(id) => navigate(groupPath(id))}
        activeFilter={groupFilter}
        onFilter={setGroupFilter}
        onClearFilters={clearGroupFilters}
        className={selectedId ? 'max-shell:hidden' : undefined}
      />
      <GroupDetail
        group={selectedGroup}
        onExploreMap={() => navigate('/map')}
        onBack={() => navigate('/groups')}
        className={selectedId ? undefined : 'max-shell:hidden'}
      />
    </>
  )
}

function ProfileRoute() {
  const { profile, setProfile } = useOutletContext()
  return <ProfilePage initialProfile={profile} onProfileChange={setProfile} />
}
