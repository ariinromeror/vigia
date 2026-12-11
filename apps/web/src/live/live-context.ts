import { createContext } from 'react';
import type { LiveClient } from './live-client.ts';

/** The one shared live client, or null while signed out. */
export const LiveContext = createContext<LiveClient | null>(null);
