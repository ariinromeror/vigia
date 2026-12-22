export interface TopicPart {
  /** Name used inside the topic texts, e.g. `{{restart}}`. */
  id: string;
  /** An i18n key the screen itself uses, so a name here can never differ from the screen. */
  label: string;
}

export interface ScreenTopicDef {
  id: string;
  parts: readonly TopicPart[];
  steps: number;
}

/** One topic per screen of the menu (not Info itself). Texts live in `info.screens.<id>`. */
export const SCREEN_TOPICS: readonly ScreenTopicDef[] = [
  {
    id: 'home',
    steps: 3,
    parts: [
      { id: 'away', label: 'home.away.title' },
      { id: 'now', label: 'home.kpi.now' },
      { id: 'memory', label: 'home.memoryChart.title' },
    ],
  },
  {
    id: 'server',
    steps: 3,
    parts: [
      { id: 'range', label: 'server.range.label' },
      { id: 'memory', label: 'server.charts.memory.title' },
    ],
  },
  {
    id: 'apps',
    steps: 4,
    parts: [
      { id: 'search', label: 'apps.search.label' },
      { id: 'addWeb', label: 'apps.addWeb' },
      { id: 'restart', label: 'actions.restart.button' },
      { id: 'stop', label: 'actions.stop.button' },
      { id: 'start', label: 'actions.start.button' },
      { id: 'logs', label: 'appDetail.logs.title' },
    ],
  },
  {
    id: 'problems',
    steps: 4,
    parts: [
      { id: 'scope', label: 'problems.scope.label' },
      { id: 'explanation', label: 'problemDetail.explanation.title' },
      { id: 'resolve', label: 'problemDetail.resolve' },
      { id: 'ignore', label: 'problemDetail.ignore' },
      { id: 'note', label: 'problemDetail.note.write' },
    ],
  },
  {
    id: 'repairs',
    steps: 4,
    parts: [
      { id: 'score', label: 'repairs.score.title' },
      { id: 'waiting', label: 'repairs.waiting.title' },
      { id: 'approve', label: 'repairs.approve' },
      { id: 'discard', label: 'repairs.discard' },
      { id: 'todo', label: 'repairs.todo.title' },
      { id: 'history', label: 'repairs.history.title' },
    ],
  },
  {
    id: 'timeline',
    steps: 3,
    parts: [
      { id: 'kind', label: 'timeline.filters.kind' },
      { id: 'date', label: 'timeline.filters.date' },
      { id: 'clear', label: 'timeline.filters.clearAll' },
    ],
  },
  {
    id: 'alerts',
    steps: 3,
    parts: [
      { id: 'apps', label: 'alerts.sections.apps.title' },
      { id: 'save', label: 'alerts.save' },
    ],
  },
  {
    id: 'backups',
    steps: 3,
    parts: [
      { id: 'summary', label: 'backups.tabs.summary' },
      { id: 'history', label: 'backups.tabs.history' },
      { id: 'restore', label: 'backups.restore.title' },
    ],
  },
  {
    id: 'audit',
    steps: 3,
    parts: [
      { id: 'kind', label: 'audit.filters.kind' },
      { id: 'date', label: 'audit.filters.date' },
    ],
  },
  {
    id: 'settings',
    steps: 3,
    parts: [
      { id: 'notifications', label: 'settings.notifications.title' },
      { id: 'access', label: 'settings.access.title' },
      { id: 'close', label: 'settings.access.close' },
      { id: 'connections', label: 'settings.connections.title' },
      { id: 'maintenance', label: 'settings.maintenance.title' },
      { id: 'noise', label: 'settings.noise.heading' },
    ],
  },
];

export const topicOf = (id: string): ScreenTopicDef | undefined => SCREEN_TOPICS.find((topic) => topic.id === id);
