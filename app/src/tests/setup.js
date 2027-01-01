import { cleanup, configure } from '@testing-library/react'
import * as matchers from '@testing-library/jest-dom/matchers'

expect.extend(matchers)

// Lazy routes and API-driven screens can take longer under a full parallel run.
configure({ asyncUtilTimeout: 3000 })

afterEach(() => {
  cleanup()
})
