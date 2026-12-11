import { fileURLToPath } from 'node:url';

export const FIXTURES = fileURLToPath(new URL('./fixtures', import.meta.url));
export const FIXTURE_PROC = `${FIXTURES}/proc`;
export const FIXTURE_SYS = `${FIXTURES}/sys`;
export const FIXTURE_SMART = `${FIXTURES}/smart.json`;
