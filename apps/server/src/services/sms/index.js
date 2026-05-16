import { createConsoleSmsProvider } from './consoleSmsProvider.js';

export function createSmsProvider(options = {}) {
  // Keep the provider behind one factory so switching to Melipayamak later does not
  // force auth API rewrites.
  return createConsoleSmsProvider(options);
}
