import { LiveServerMessage, type LiveTopic } from '@vigia/shared';
import { getNetwork } from '../api/network.ts';
import { nextDelayMs } from './reconnect-delay.ts';

export type LiveStatus = 'connecting' | 'open' | 'closed';
export type LiveHandler = (message: LiveServerMessage) => void;

export interface LiveClientOptions {
  url: string;
  onExpired: () => void;
  WebSocketImpl?: typeof WebSocket;
}

export interface LiveClient {
  subscribe: (topic: LiveTopic, handler: LiveHandler) => () => void;
  onStatus: (listener: (status: LiveStatus) => void) => () => void;
  getStatus: () => LiveStatus;
  close: () => void;
}

const EXPIRED_CODE = 4401;
const NO_RETRY_CODES = [4403, 4429];
const OPEN = 1;

/** Which topic a server message belongs to, or null when it is not routable. */
export function topicOf(message: LiveServerMessage): string | null {
  if (message.type === 'log') return `logs:${message.app}`;
  if (message.type === 'error') return null;
  // A change notice is named after what happened; the screens subscribe to the topic it happened to.
  if (message.type === 'problems-changed') return 'problems';
  if (message.type === 'timeline-changed') return 'timeline';
  return message.type;
}

export function createLiveClient(options: LiveClientOptions): LiveClient {
  const Impl = options.WebSocketImpl ?? getNetwork().WebSocket;
  const handlers = new Map<string, Set<LiveHandler>>();
  const listeners = new Set<(status: LiveStatus) => void>();
  let socket: WebSocket | null = null;
  let status: LiveStatus = 'connecting';
  let attempt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  const setStatus = (next: LiveStatus) => {
    status = next;
    listeners.forEach((listener) => {
      listener(next);
    });
  };
  const send = (type: 'subscribe' | 'unsubscribe', topic: string) => {
    if (socket?.readyState === OPEN) socket.send(JSON.stringify({ type, topic }));
  };

  const handleMessage = (raw: unknown) => {
    let json: unknown;
    try {
      json = JSON.parse(String(raw));
    } catch {
      return;
    }
    const parsed = LiveServerMessage.safeParse(json);
    if (!parsed.success) return;
    const topic = topicOf(parsed.data);
    if (topic !== null)
      handlers.get(topic)?.forEach((handler) => {
        handler(parsed.data);
      });
  };

  const connect = () => {
    setStatus('connecting');
    const current = new Impl(options.url);
    socket = current;
    current.onopen = () => {
      attempt = 0;
      setStatus('open');
      handlers.forEach((_set, topic) => {
        send('subscribe', topic);
      });
    };
    current.onmessage = (event) => {
      handleMessage(event.data);
    };
    current.onclose = (event) => {
      if (stopped || socket !== current) return;
      setStatus('closed');
      if (event.code === EXPIRED_CODE) {
        stopped = true;
        options.onExpired();
      } else if (!NO_RETRY_CODES.includes(event.code)) {
        timer = setTimeout(connect, nextDelayMs(attempt));
        attempt += 1;
      }
    };
  };

  connect();

  return {
    subscribe(topic, handler) {
      let set = handlers.get(topic);
      if (!set) {
        set = new Set();
        handlers.set(topic, set);
        send('subscribe', topic);
      }
      set.add(handler);
      return () => {
        const current = handlers.get(topic);
        if (!current?.delete(handler) || current.size > 0) return;
        handlers.delete(topic);
        send('unsubscribe', topic);
      };
    },
    onStatus(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getStatus: () => status,
    close() {
      stopped = true;
      clearTimeout(timer);
      socket?.close();
      setStatus('closed');
    },
  };
}
