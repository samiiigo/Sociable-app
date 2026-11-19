/** Best available display name for a group roster entry. */
export function memberLabel(member) {
  return (
    member.display_name ||
    [member.first_name, member.last_name].filter(Boolean).join(' ') ||
    member.username ||
    '?'
  )
}

/** The member's profile picture URL, or null when they have none. */
export function memberAvatar(member) {
  return typeof member?.avatar_url === 'string' && member.avatar_url
    ? member.avatar_url
    : null
}
