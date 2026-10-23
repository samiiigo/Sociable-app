import { useEffect, useMemo, useState } from 'react'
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
import { filterEvents } from '@/lib/eventSearch'
import { DEFAULT_PROFILE } from '@/lib/profile'

export default function App() {
  const [tab, setTab] = useState('events')
  // Shared universal search query — lives across the Events and Map tabs.
  const [searchQuery, setSearchQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState(null)
  const [groupQuery, setGroupQuery] = useState('')
  const [groupFilter, setGroupFilter] = useState(null)
  const [selectedGroupId, setSelectedGroupId] = useState(null)
  const [selectedEventId, setSelectedEventId] = useState(null)
  const [events, setEvents] = useState([])
  const [profile, setProfile] = useState(DEFAULT_PROFILE)

  const groups = []
  const selectedGroup = groups.find((g) => g.id === selectedGroupId) ?? null
  const selectedEvent = events.find((e) => e.id === selectedEventId) ?? null

  useEffect(() => {
    let cancelled = false
    getEvents().then((data) => {
      if (!cancelled) setEvents(data)
    })
    return () => {
      cancelled = true
    }
  }, [])

  // One shared filtered dataset: the Events list and the Map are two views
  // of the same results, so filtering happens here, not in either tab.
  const filteredEvents = useMemo(
    () => filterEvents(events, { query: searchQuery, filter: activeFilter }),
    [events, searchQuery, activeFilter],
  )

  function clearEventFilters() {
    setSearchQuery('')
    setActiveFilter(null)
  }

  function clearGroupFilters() {
    setGroupQuery('')
    setGroupFilter(null)
  }

  /** Enter / history click: filter the events list (and switch to Events). */
  function handleSearchSubmit(query) {
    setSearchQuery(query)
    setTab('events')
    if (!query) setSelectedEventId(null)
  }

  /** Dropdown event click: apply the query, open that event on the Events tab. */
  function handleSearchSelectEvent(event, query) {
    setSearchQuery(query ?? '')
    setSelectedEventId(event.id)
    setTab('events')
  }

  return (
    <div className="relative flex h-dvh w-full min-w-[320px] overflow-hidden bg-[var(--color-bg)]">
      <Sidebar active={tab} onSelect={setTab} />

      <Header
        searchQuery={searchQuery}
        events={events}
        profile={profile}
        onSearchSubmit={handleSearchSubmit}
        onSearchSelectEvent={handleSearchSelectEvent}
        onOpenProfile={() => setTab('profile')}
        onOpenSettings={() => setTab('settings')}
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
          {tab === 'events' ? (
            <>
              <EventList
                events={filteredEvents}
                totalCount={events.length}
                searchQuery={searchQuery}
                selectedId={selectedEventId}
                onSelect={setSelectedEventId}
                activeFilter={activeFilter}
                onFilter={setActiveFilter}
                onClearFilters={clearEventFilters}
                onExploreMap={() => setTab('map')}
                className={selectedEventId ? 'max-shell:hidden' : undefined}
              />
              <EventDetails
                event={selectedEvent}
                onExploreMap={() => setTab('map')}
                onBack={() => setSelectedEventId(null)}
                className={selectedEventId ? undefined : 'max-shell:hidden'}
              />
            </>
          ) : null}

          {tab === 'map' ? <MapView /> : null}

          {tab === 'groups' ? (
            <>
              <GroupList
                groups={groups}
                query={groupQuery}
                onQuery={setGroupQuery}
                selectedId={selectedGroupId}
                onSelect={setSelectedGroupId}
                activeFilter={groupFilter}
                onFilter={setGroupFilter}
                onClearFilters={clearGroupFilters}
                className={selectedGroupId ? 'max-shell:hidden' : undefined}
              />
              <GroupDetail
                group={selectedGroup}
                onExploreMap={() => setTab('map')}
                onBack={() => setSelectedGroupId(null)}
                className={selectedGroupId ? undefined : 'max-shell:hidden'}
              />
            </>
          ) : null}

          {tab === 'settings' ? <SettingsPage /> : null}

          {tab === 'profile' ? (
            <ProfilePage initialProfile={profile} onProfileChange={setProfile} />
          ) : null}
        </div>
      </div>

      <BottomNav active={tab} onSelect={setTab} />
    </div>
  )
}
