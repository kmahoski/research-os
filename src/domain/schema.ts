import { z } from 'zod'

// The static server disallows evaluating strings as scripts. Use the regular
// schema parser without probing for dynamically generated functions.
z.config({ jitless: true })

export { z }
