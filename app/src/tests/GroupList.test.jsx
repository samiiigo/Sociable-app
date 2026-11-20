import { fireEvent, render, screen } from '@testing-library/react'
import { GroupList } from '../components/groups/GroupList'

const groups = [
  { id: 'one', name: 'Coffee crew', description: 'Morning meetups', status: 'open', member_count: 3 },
  { id: 'two', name: 'Weekend walkers', description: 'Trails', status: 'closed', member_count: 5 },
]

it('filters conversations from the top-bar query prop', () => {
  const { rerender } = render(<GroupList groups={groups} query="" />)
  expect(screen.getByText('Coffee crew')).toBeInTheDocument()
  expect(screen.getByText('Weekend walkers')).toBeInTheDocument()
  expect(screen.queryByRole('searchbox', { name: 'Search conversations' })).not.toBeInTheDocument()

  rerender(<GroupList groups={groups} query="coffee" />)
  expect(screen.getByText('Coffee crew')).toBeInTheDocument()
  expect(screen.queryByText('Weekend walkers')).not.toBeInTheDocument()

  rerender(<GroupList groups={groups} query="zzzz" onClearSearch={vi.fn()} />)
  expect(screen.getByText('No groups found')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Clear Search' }))
})

it('keeps group selection available from the inbox', () => {
  const onSelect = vi.fn()
  render(<GroupList groups={groups} selectedId="one" onSelect={onSelect} />)
  expect(screen.getByRole('button', { name: /Coffee crew/ })).toHaveAttribute('aria-current', 'true')
  fireEvent.click(screen.getByRole('button', { name: /Weekend walkers/ }))
  expect(onSelect).toHaveBeenCalledWith('two')
})

it('offers event discovery from the empty inbox', () => {
  const onExploreEvents = vi.fn()
  render(<GroupList groups={[]} onExploreEvents={onExploreEvents} />)
  fireEvent.click(screen.getByRole('button', { name: 'Explore Events' }))
  expect(onExploreEvents).toHaveBeenCalledOnce()
})
