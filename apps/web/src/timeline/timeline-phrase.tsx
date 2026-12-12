import type { TFunction } from 'i18next';
import { Link } from 'react-router';
import type { TimelineEvent } from '@vigia/shared';

/** The sentence of an event, from what the server stores: `subject` is the app, the problem title or the user. */
export function phraseText(event: TimelineEvent, t: TFunction): string {
  const { kind, subject } = event;
  switch (kind) {
    case 'app-down':
      return t('timeline.what.appDown', { name: event.app ?? subject ?? t('timeline.what.anApp') });
    case 'problem-new':
      return subject
        ? t('timeline.what.problemNew', { title: subject })
        : t('timeline.what.problemNewBare');
    case 'problem-reopened':
      return subject
        ? t('timeline.what.problemReopened', { title: subject })
        : t('timeline.what.problemReopenedBare');
    case 'internet-outage':
      return t('timeline.what.internetOutage');
    case 'ssh-login': {
      const user = subject ?? event.data['user'];
      return user ? t('timeline.what.sshLogin', { user }) : t('timeline.what.sshLoginBare');
    }
    case 'action':
      return subject ? t('timeline.what.action', { subject }) : t('timeline.what.actionBare');
    case 'maintenance':
      return subject
        ? t('timeline.what.maintenance', { subject })
        : t('timeline.what.maintenanceBare');
  }
}

/** The sentence; problem events link to their problem. */
export function Phrase({ event, t }: { event: TimelineEvent; t: TFunction }) {
  const text = phraseText(event, t);
  if (event.problemId && (event.kind === 'problem-new' || event.kind === 'problem-reopened'))
    return (
      <Link className="row-link" to={`/problems/${event.problemId}`}>
        {text}
      </Link>
    );
  return <span>{text}</span>;
}

/** Small grey line under the sentence, when there is something more to say. */
export function metaText(event: TimelineEvent, t: TFunction): string | null {
  const ip = event.data['ip'];
  if (event.kind === 'ssh-login' && ip) return t('timeline.meta.from', { ip });
  if ((event.kind === 'problem-new' || event.kind === 'problem-reopened') && event.app)
    return event.app;
  return null;
}
