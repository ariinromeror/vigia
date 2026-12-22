import { LiveClientMessage, type LiveServerMessage } from '@vigia/shared';
import { demoAppLogLine, demoApps } from './data/apps.ts';
import { demoHostStatus } from './data/host.ts';
import { demoLanguage, onDemoLanguageChange } from './demo-language.ts';

const STATUS_EVERY_MS = 5000;
const LOGS_EVERY_MS = 3000;
const LOGS_PREFIX = 'logs:';
const WIGGLE = [0, 2, -1, 3, -2, 1, 4];

/**
 * The demo's stand-in for WebSocket. It has the shape live-client.ts uses (readyState, on*, send, close),
 * so it is handed over as `typeof WebSocket` through setNetwork. It opens on the next tick, feeds the
 * `host` and `apps` topics at once and every 5 s and `logs:<app>` every 3 s. The other topics have no feed.
 * When the visitor changes the language it tells the subscribed screens to ask for their data again.
 */
export class DemoSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;

  readyState = 0;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;

  readonly url: string;
  private readonly feeds = new Map<string, ReturnType<typeof setInterval>>();
  private openTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly topics = new Set<string>();
  private readonly stopListening = onDemoLanguageChange(() => { this.announceLanguage(); });
  private readonly firstTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private tick = 0;

  constructor(url: string) {
    this.url = url;
    this.openTimer = setTimeout(() => {
      this.readyState = DemoSocket.OPEN;
      this.onopen?.();
    }, 0);
  }

  /** Reads the same frames the real server reads: subscribe and unsubscribe. Anything else is ignored. */
  send(data: string): void {
    if (this.readyState !== DemoSocket.OPEN) return;
    let json: unknown;
    try {
      json = JSON.parse(data);
    } catch {
      return;
    }
    const frame = LiveClientMessage.safeParse(json);
    if (!frame.success) return;
    if (frame.data.type === 'subscribe') {
      this.topics.add(frame.data.topic);
      this.startFeed(frame.data.topic);
    } else {
      this.topics.delete(frame.data.topic);
      this.stopFeed(frame.data.topic);
    }
  }

  close(): void {
    if (this.readyState === DemoSocket.CLOSED) return;
    clearTimeout(this.openTimer);
    this.stopListening();
    for (const topic of [...this.feeds.keys()]) this.stopFeed(topic);
    this.readyState = DemoSocket.CLOSED;
    this.onclose?.({ code: 1000 });
  }

  private startFeed(topic: string): void {
    if (this.feeds.has(topic)) return;
    if (topic === 'host') {
      this.startStatusFeed(topic, () => this.hostMessage());
    } else if (topic === 'apps') {
      this.startStatusFeed(topic, () => this.appsMessage());
    } else if (topic.startsWith(LOGS_PREFIX)) {
      const app = topic.slice(LOGS_PREFIX.length);
      this.feeds.set(topic, setInterval(() => { this.emit(this.logMessage(app)); }, LOGS_EVERY_MS));
    }
  }

  private startStatusFeed(topic: string, message: () => LiveServerMessage): void {
    this.feeds.set(topic, setInterval(() => { this.emit(message()); }, STATUS_EVERY_MS));
    // Next tick, like a real server: the live client adds its handler after sending `subscribe`.
    this.firstTimers.set(topic, setTimeout(() => { this.emit(message()); }, 0));
  }

  /** The same notices the real server sends, so the screens that are open reload in the new language. */
  private announceLanguage(): void {
    if (this.readyState !== DemoSocket.OPEN) return;
    if (this.topics.has('apps')) this.emit(this.appsMessage());
    if (this.topics.has('problems')) this.emit({ type: 'problems-changed' });
    if (this.topics.has('timeline')) this.emit({ type: 'timeline-changed' });
  }

  private stopFeed(topic: string): void {
    clearTimeout(this.firstTimers.get(topic));
    this.firstTimers.delete(topic);
    clearInterval(this.feeds.get(topic));
    this.feeds.delete(topic);
  }

  private emit(message: LiveServerMessage): void {
    this.onmessage?.({ data: JSON.stringify(message) });
  }

  /** The demo host with a few points of wiggle on the numbers that move on screen. */
  private hostMessage(): LiveServerMessage {
    const wiggle = WIGGLE[this.tick % WIGGLE.length] ?? 0;
    this.tick += 1;
    const status = demoHostStatus(Date.now());
    return {
      type: 'host',
      data: {
        ...status,
        cpuPct: status.cpuPct + wiggle,
        netRxBps: status.netRxBps + wiggle * 256,
        netTxBps: status.netTxBps + wiggle * 128,
        tempC: (status.tempC ?? 52) + wiggle / 2,
      },
    };
  }

  private appsMessage(): LiveServerMessage {
    return { type: 'apps', data: demoApps(Date.now(), demoLanguage()) };
  }

  private logMessage(app: string): LiveServerMessage {
    return { type: 'log', app, line: demoAppLogLine(Date.now()) };
  }
}

/**
 * DemoSocket typed as the browser WebSocket, for `setNetwork({ WebSocket })` and `createLiveClient`.
 * The cast is needed because the real type has more members (binaryType, addEventListener...) that
 * the live client never uses.
 */
export const DemoWebSocket = DemoSocket as unknown as typeof WebSocket;
