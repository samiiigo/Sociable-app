import { useState } from 'react'
import { Sidebar } from './components/Sidebar'
import { Header } from './components/Header'
import { EventList } from './components/events/EventList'
import { EventDetail } from './components/events/EventDetail'
import { MapView } from './components/map/MapView'
import { GroupList } from './components/groups/GroupList'
import { GroupDetail } from './components/groups/GroupDetail'

export default function App() {
  const [tab, setTab] = useState('events')
  const [listQuery, setListQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState(null)
  const [mapQuery, setMapQuery] = useState('')
  const [groupQuery, setGroupQuery] = useState('')
  const [groupFilter, setGroupFilter] = useState(null)
  const [selectedGroupId, setSelectedGroupId] = useState(null)

  const events = []
  const groups = []
  const selectedGroup = groups.find((g) => g.id === selectedGroupId) ?? null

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
              query={listQuery}
              onQuery={setListQuery}
              activeFilter={activeFilter}
              onFilter={setActiveFilter}
              onClearFilters={clearEventFilters}
              onExploreMap={() => setTab('map')}
              count={0}
            />
            <EventDetail onExploreMap={() => setTab('map')} />
          </>
        ) : null}

        {tab === 'map' ? (
          <MapView
            events={events}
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
