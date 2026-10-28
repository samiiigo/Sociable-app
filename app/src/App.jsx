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
  useSearchParams,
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
import { NotFound } from './components/NotFound'
import { getEvents } from './services/eventService'
import { SignupPage } from './components/auth/SignupPage'
import { ConfirmEmailPage } from './components/auth/ConfirmEmailPage'
import { EmailVerifiedPage } from './components/auth/EmailVerifiedPage'
import { LoginPage } from './components/auth/LoginPage'
import { RequireAuth } from './components/auth/RequireAuth'
import { logout } from './services/authService'
import { notifySessionEnded } from './lib/authSession'
import { ResendVerificationPage } from './components/auth/ResendVerificationPage'
import {
  EVENT_CACHE_REFRESH_MS,
  readEventCache,
  writeEventCache,
} from '@/lib/eventCache'
import { filterEvents, toggleEventFilter } from '@/lib/eventSearch'
import { delayUntil, isEventOver, nextEventBoundary } from '@/lib/eventTime'
import { DEFAULT_PROFILE } from '@/lib/profile'

function eventPath(id) {
  return `/events/${encodeURIComponent(id)}`
}

function groupPath(id) {
  return `/groups/${encodeURIComponent(id)}`
}

/** Keep a non-empty search on the path as `?search=`. */
function withSearch(path, search) {
  const value = typeof search === 'string' ? search : ''
  if (!value.trim()) return path
  const params = new URLSearchParams()
  params.set('search', value)
  return `${path}?${params.toString()}`
}

function RedirectToEvents() {
  const [params] = useSearchParams()
  return <Navigate to={withSearch('/events', params.get('search') ?? '')} replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/auth/confirm" element={<ConfirmEmailPage />} />
      <Route path="/auth/verified" element={<EmailVerifiedPage />} />
      <Route
      path="/auth/resend"
      element={<ResendVerificationPage />}
    />

      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<RedirectToEvents />} />
          <Route path="events/:eventId?" element={<EventsRoute />} />
          <Route path="map" element={<MapView />} />
          <Route path="groups/:groupId?" element={<GroupsRoute />} />
          <Route path="profile/edit?" element={<ProfileRoute />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  )
}

function AppShell() {
  const navigate = useNavigate()
  const location = useLocation()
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
  const [eventSort, setEventSort] = useState('upcoming')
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
  const [profile, setProfile] = useState(() => DEFAULT_PROFILE)
  const abortRef = useRef(null)
  const eventsRef = useRef(events)
  const savedAtRef = useRef(savedAt)
  eventsRef.current = events
  savedAtRef.current = savedAt

  /** Local UI state for group RSVP design until APIs exist. */
  const [groups, setGroups] = useState([])
  const [rsvpEventIds, setRsvpEventIds] = useState(() => new Set())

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

  function clearGroupFilters() {
    setGroupFilter(null)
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
        events={onGroups ? [] : liveEvents}
        placeholder={onGroups ? 'Search groups...' : 'Search events...'}
        profile={profile}
        onSearchSubmit={handleSearchSubmit}
        onSearchSelectEvent={handleSearchSelectEvent}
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
              setGroups,
              rsvpEventIds,
              setRsvpEventIds,
              groupQuery,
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
    groups,
    setGroups,
    rsvpEventIds,
    setRsvpEventIds,
  } = useOutletContext()
  const { eventId } = useParams()
  const navigate = useNavigate()
  const selectedId = eventId ?? null
  const selectedFromList = events.find((event) => event.id === selectedId) ?? null
  const selectedEvent =
    selectedFromList && !isEventOver(selectedFromList, now) ? selectedFromList : null

  const eventGroups = useMemo(
    () => (selectedId ? groups.filter((g) => g.event_id === selectedId) : []),
    [groups, selectedId],
  )
  const groupLabelsByEventId = useMemo(() => {
    const labels = {}
    for (const g of groups) {
      if (g.viewer_membership && g.event_id) labels[g.event_id] = g.name
    }
    return labels
  }, [groups])
  const viewerRsvp = selectedId ? rsvpEventIds.has(selectedId) : false
  const viewerGroup = eventGroups.find((g) => g.viewer_membership) ?? null

  useEffect(() => {
    if (selectedId && selectedFromList && isEventOver(selectedFromList, now)) {
      navigate(withSearch('/events', searchQuery), { replace: true })
    }
  }, [navigate, now, searchQuery, selectedFromList, selectedId])

  return (
    <>
      <EventList
        events={filteredEvents}
        totalCount={liveEvents.length}
        searchQuery={searchQuery}
        selectedId={selectedId}
        onSelect={(id) => navigate(withSearch(eventPath(id), searchQuery))}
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
        className={selectedId ? 'max-shell:hidden' : undefined}
      />
      <EventDetails
        event={selectedEvent}
        groups={eventGroups}
        viewerRsvp={viewerRsvp}
        viewerGroupId={viewerGroup?.id ?? null}
        onExploreMap={() => navigate('/map')}
        onBack={() => navigate(withSearch('/events', searchQuery))}
        onSelectGroup={(id) => navigate(withSearch(groupPath(id), searchQuery))}
        onRsvp={() => {
          if (!selectedId) return
          const leaving = rsvpEventIds.has(selectedId)
          setRsvpEventIds((prev) => {
            const next = new Set(prev)
            if (leaving) next.delete(selectedId)
            else next.add(selectedId)
            return next
          })
          if (leaving) {
            setGroups((gs) =>
              gs.map((g) =>
                g.event_id === selectedId && g.viewer_membership
                  ? {
                      ...g,
                      viewer_membership: null,
                      member_count: Math.max(0, (g.member_count || 1) - 1),
                      members: (g.members || []).filter((m) => m.id !== 'me'),
                    }
                  : g,
              ),
            )
          }
        }}
        onJoinGroup={(groupId) => {
          if (!selectedId || !viewerRsvp || viewerGroup) return
          setGroups((gs) =>
            gs.map((g) =>
              g.id === groupId
                ? {
                    ...g,
                    viewer_membership: { role: 'member' },
                    member_count: (g.member_count || 0) + 1,
                    members: [
                      ...(g.members || []),
                      { id: 'me', display_name: 'You', role: 'member' },
                    ],
                  }
                : g,
            ),
          )
        }}
        onLeaveGroup={(groupId) => {
          setGroups((gs) =>
            gs.map((g) =>
              g.id === groupId && g.viewer_membership
                ? {
                    ...g,
                    viewer_membership: null,
                    member_count: Math.max(0, (g.member_count || 1) - 1),
                    members: (g.members || []).filter((m) => m.id !== 'me'),
                  }
                : g,
            ),
          )
        }}
        onDeleteGroup={(groupId) => {
          setGroups((gs) => gs.filter((g) => g.id !== groupId))
        }}
        onCreateGroup={(event, payload) => {
          if (!event?.id || viewerGroup) return
          setRsvpEventIds((prev) => new Set(prev).add(event.id))
          const id = `local-${Date.now()}`
          setGroups((gs) => [
            {
              id,
              event_id: event.id,
              name: payload.name,
              description: payload.description,
              max_members: payload.max_members,
              member_count: 1,
              status: 'open',
              viewer_membership: { role: 'owner' },
              members: [{ id: 'me', display_name: 'You', role: 'owner' }],
              event,
            },
            ...gs,
          ])
          navigate(withSearch(groupPath(id), searchQuery))
        }}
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
    groupFilter,
    setGroupFilter,
    clearGroupFilters,
    setGroups,
    rsvpEventIds,
  } = useOutletContext()
  const { groupId } = useParams()
  const navigate = useNavigate()
  const selectedId = groupId ?? null
  const selectedGroup = groups.find((group) => group.id === selectedId) ?? null
  const linkedEvent =
    selectedGroup?.event ||
    events.find((e) => e.id === selectedGroup?.event_id) ||
    null
  const viewerRsvp = selectedGroup?.event_id
    ? rsvpEventIds.has(selectedGroup.event_id)
    : Boolean(selectedGroup?.viewer_membership)

  return (
    <>
      <GroupList
        groups={groups}
        events={events}
        query={groupQuery}
        selectedId={selectedId}
        onSelect={(id) => navigate(withSearch(groupPath(id), groupQuery))}
        activeFilter={groupFilter}
        onFilter={setGroupFilter}
        onClearFilters={clearGroupFilters}
        className={selectedId ? 'max-shell:hidden' : undefined}
      />
      <GroupDetail
        group={selectedGroup}
        event={linkedEvent}
        members={selectedGroup?.viewer_membership ? selectedGroup.members || [] : []}
        viewerRsvp={viewerRsvp}
        viewerMembership={selectedGroup?.viewer_membership ?? null}
        onExploreMap={() => navigate('/map')}
        onBack={() => navigate(withSearch('/groups', groupQuery))}
        onOpenEvent={(event) => navigate(eventPath(event.id))}
        onJoin={() => {
          if (!selectedGroup || !viewerRsvp || selectedGroup.viewer_membership) return
          const alreadyInEvent = groups.some(
            (g) => g.event_id === selectedGroup.event_id && g.viewer_membership,
          )
          if (alreadyInEvent) return
          setGroups((gs) =>
            gs.map((g) =>
              g.id === selectedGroup.id
                ? {
                    ...g,
                    viewer_membership: { role: 'member' },
                    member_count: (g.member_count || 0) + 1,
                    members: [
                      ...(g.members || []),
                      { id: 'me', display_name: 'You', role: 'member' },
                    ],
                  }
                : g,
            ),
          )
        }}
        onLeave={() => {
          if (!selectedGroup?.viewer_membership || selectedGroup.viewer_membership.role === 'owner') {
            return
          }
          setGroups((gs) =>
            gs.map((g) =>
              g.id === selectedGroup.id
                ? {
                    ...g,
                    viewer_membership: null,
                    member_count: Math.max(0, (g.member_count || 1) - 1),
                    members: (g.members || []).filter((m) => m.id !== 'me'),
                  }
                : g,
            ),
          )
        }}
        onDelete={() => {
          if (selectedGroup?.viewer_membership?.role !== 'owner') return
          const id = selectedGroup.id
          setGroups((gs) => gs.filter((g) => g.id !== id))
          navigate(withSearch('/groups', groupQuery))
        }}
        className={selectedId ? undefined : 'max-shell:hidden'}
      />
    </>
  )
}

  function ProfileRoute() {
    const { profile, setProfile } = useOutletContext()
    return <ProfilePage initialProfile={profile} onProfileChange={setProfile} />
  }

