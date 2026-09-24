import { CalendarDays, Map, Users } from 'lucide-react'

/** Primary destinations shared by Sidebar (desktop) and BottomNav (mobile). */
export const NAV_ITEMS = [
  { id: 'events', label: 'Events', icon: CalendarDays },
  { id: 'map', label: 'Map', icon: Map },
  { id: 'groups', label: 'Groups', icon: Users },
]
