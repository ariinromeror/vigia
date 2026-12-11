import { useEffect, useState, type ReactNode } from 'react';
import { expireSession } from '../api/api-fetch.ts';
import { useSession } from '../session/session-context.ts';
import { createLiveClient, type LiveClient } from './live-client.ts';
import { LiveContext } from './live-context.ts';

function liveUrl(): string {
  const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${scheme}//${location.host}/api/live`;
}

/** Opens one WebSocket while the session is authenticated and closes it on sign out. */
export function LiveProvider({
  children,
  WebSocketImpl,
}: {
  children: ReactNode;
  WebSocketImpl?: typeof WebSocket;
}) {
  const { status } = useSession();
  const [client, setClient] = useState<LiveClient | null>(null);

  useEffect(() => {
    if (status !== 'authenticated') return;
    const created = createLiveClient({
      url: liveUrl(),
      onExpired: expireSession,
      ...(WebSocketImpl ? { WebSocketImpl } : {}),
    });
    setClient(created);
    return () => {
      created.close();
      setClient(null);
    };
  }, [status, WebSocketImpl]);

  return <LiveContext value={client}>{children}</LiveContext>;
}
