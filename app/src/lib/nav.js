import { CalendarDays, Map, Users } from 'lucide-react'

/** Primary destinations shared by Sidebar (desktop) and BottomNav (mobile). */
export const NAV_ITEMS = [
  { id: 'events', label: 'Events', to: '/events', icon: CalendarDays },
  { id: 'map', label: 'Map', to: '/map', icon: Map },
  { id: 'groups', label: 'Groups', to: '/groups', icon: Users },
]
