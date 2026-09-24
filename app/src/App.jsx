import { useEffect, useMemo, useState } from 'react'
import { Sidebar } from './components/Sidebar'
import { Header } from './components/Header'
import { EventList } from './components/events/EventList'
import { EventDetails } from './components/events/EventDetails'
import { MapView } from './components/map/MapView'
import { GroupList } from './components/groups/GroupList'
import { GroupDetail } from './components/groups/GroupDetail'
import { getEvents } from './services/eventService'
import { filterEvents } from '@/lib/eventSearch'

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
    <div className="relative flex min-h-screen w-full bg-[var(--color-bg)]">
      <Sidebar active={tab} onSelect={setTab} />

      <Header
        searchQuery={searchQuery}
        events={events}
        onSearchSubmit={handleSearchSubmit}
        onSearchSelectEvent={handleSearchSelectEvent}
      />

      <div className="flex min-h-screen flex-1 bg-[var(--color-bg)] pl-20 pt-16">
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
            />
            <EventDetails
              event={selectedEvent}
              onExploreMap={() => setTab('map')}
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
            />
            <GroupDetail
              group={selectedGroup}
              onExploreMap={() => setTab('map')}
            />
          </>
        ) : null}
      </div>
    </div>
  )
}
