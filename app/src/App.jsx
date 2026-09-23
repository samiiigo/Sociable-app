import { useState } from 'react'
import { Sidebar } from './components/Sidebar'
import { ProfileMenu } from './components/ProfileMenu'
import { EventList } from './components/events/EventList'
import { EventDetail } from './components/events/EventDetail'
import { GroupList } from './components/groups/GroupList'
import { GroupDetail } from './components/groups/GroupDetail'
import { MapView } from './components/map/MapView'
import { useAppearance } from './hooks/useAppearance'

/** Root shell: tab navigation, search state, and selected event/group. */
export default function App() {
  const { appearance, setAppearance } = useAppearance()
  const [tab, setTab] = useState('events')
  const events = []
  const groups = []
  const [eventQuery, setEventQuery] = useState('')
  const [groupQuery, setGroupQuery] = useState('')
  const [mapQuery, setMapQuery] = useState('')
  const [selectedEventId, setSelectedEventId] = useState(null)
  const [selectedGroupId, setSelectedGroupId] = useState(null)

  const selectedEvent = events.find((e) => e.id === selectedEventId) ?? null
  const selectedGroup = groups.find((g) => g.id === selectedGroupId) ?? null

  return (
    <div className="flex h-full overflow-hidden bg-[var(--color-bg)]">
      <Sidebar active={tab} onSelect={setTab} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4">
          <h1 className="text-lg font-semibold tracking-tight text-[var(--color-text)]">
            Sociable
          </h1>
          <ProfileMenu appearance={appearance} setAppearance={setAppearance} />
        </header>

        <main className="flex min-h-0 flex-1 items-stretch">
          {tab === 'events' ? (
            <>
              <EventList
                events={events}
                query={eventQuery}
                onQuery={setEventQuery}
                selectedId={selectedEventId}
                onSelect={setSelectedEventId}
                onExploreMap={() => setTab('map')}
              />
              <EventDetail event={selectedEvent} />
            </>
          ) : null}

          {tab === 'groups' ? (
            <>
              <GroupList
                groups={groups}
                query={groupQuery}
                onQuery={setGroupQuery}
                selectedId={selectedGroupId}
                onSelect={setSelectedGroupId}
              />
              <GroupDetail group={selectedGroup} />
            </>
          ) : null}

          {tab === 'map' ? (
            <MapView
              events={events}
              query={mapQuery}
              onQuery={setMapQuery}
              onViewEvent={(id) => {
                setSelectedEventId(id)
                setTab('events')
              }}
            />
          ) : null}
        </main>
      </div>
    </div>
  )
}
