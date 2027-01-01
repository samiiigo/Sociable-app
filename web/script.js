// Content stays visible in CSS. Animate only when it enters the viewport,
// so missing JavaScript or unsupported animation APIs never hide a section.
const initializeScrollReveal = () => {
  if (!('IntersectionObserver' in window) ||
      typeof Element.prototype.animate !== 'function' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return

  let observer
  try {
    observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        observer.unobserve(entry.target)
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return

        try {
          entry.target.animate([
            { opacity: 0, transform: 'translateY(22px)' },
            { opacity: 1, transform: 'translateY(0)' },
          ], { duration: 650, easing: 'ease', fill: 'none' })
        } catch {
          // The default visible styles remain if animation cannot start.
        }
      })
    }, { threshold: 0.01 })

    document.querySelectorAll('.reveal').forEach((element) => observer.observe(element))
  } catch {
    observer?.disconnect()
  }
}

initializeScrollReveal()

const header = document.querySelector('[data-header]')
const menuButton = document.querySelector('.menu-button')
const siteNav = document.querySelector('.site-nav')
const rsvpButton = document.querySelector('[data-demo-rsvp]')

const updateHeader = () => header?.classList.toggle('scrolled', window.scrollY > 16)
updateHeader()
window.addEventListener('scroll', updateHeader, { passive: true })

const closeMenu = () => {
  menuButton?.setAttribute('aria-expanded', 'false')
  siteNav?.classList.remove('open')
}

menuButton?.addEventListener('click', () => {
  const isOpen = menuButton.getAttribute('aria-expanded') === 'true'
  menuButton.setAttribute('aria-expanded', String(!isOpen))
  siteNav?.classList.toggle('open', !isOpen)
})

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menuButton?.getAttribute('aria-expanded') === 'true') {
    closeMenu()
    menuButton.focus()
  }
})

siteNav?.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    closeMenu()
  })
})

rsvpButton?.addEventListener('click', () => {
  const isGoing = rsvpButton.classList.toggle('is-going')
  rsvpButton.setAttribute('aria-pressed', String(isGoing))
  const label = rsvpButton.querySelector('[data-rsvp-label]')
  const count = rsvpButton.querySelector('[data-rsvp-count]')

  label.textContent = isGoing ? 'Cancel RSVP' : 'RSVP'
  count.textContent = isGoing ? '13' : '12'
})

document.querySelector('[data-year]').textContent = new Date().getFullYear()
