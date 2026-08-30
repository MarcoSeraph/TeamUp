/// <reference types="vitest/globals" />
import type { uniStub } from './setup'

declare global {
  // eslint-disable-next-line no-var
  var uni: typeof uniStub
}

export {}
