import { useEffect, useState } from 'react'
import { Sidebar } from './components/Sidebar'
import { Header } from './components/Header'
import { EventList } from './components/events/EventList'
import { EventDetails } from './components/events/EventDetails'
import { MapView } from './components/map/MapView'
import { GroupList } from './components/groups/GroupList'
import { GroupDetail } from './components/groups/GroupDetail'
import { getEvents } from './services/eventService'

export default function App() {
  const [tab, setTab] = useState('events')
  const [listQuery, setListQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState(null)
  const [mapQuery, setMapQuery] = useState('')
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

  function clearEventFilters() {
    setListQuery('')
    setActiveFilter(null)
  }

  function clearGroupFilters() {
    setGroupQuery('')
    setGroupFilter(null)
  }

  return (
    <div className="relative flex min-h-screen w-full bg-[var(--color-bg)]">
      <Sidebar active={tab} onSelect={setTab} />

      <Header />

      <div className="flex min-h-screen flex-1 bg-[var(--color-bg)] pl-20 pt-16">
        {tab === 'events' ? (
          <>
            <EventList
              events={events}
              query={listQuery}
              onQuery={setListQuery}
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

        {tab === 'map' ? (
          <MapView
            events={[]}
            query={mapQuery}
            onQuery={setMapQuery}
            onViewEvent={() => setTab('events')}
          />
        ) : null}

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
