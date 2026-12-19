import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { Icon } from '../icons/icon.tsx';
import { MENU_ITEMS } from '../shell/menu-items.ts';
import { InfoNotFound } from './info-not-found.tsx';
import { topicOf, type ScreenTopicDef } from './screen-topics.ts';

function Article({ topic }: { topic: ScreenTopicDef }) {
  const { t } = useTranslation();
  const heading = useRef<HTMLHeadingElement>(null);
  const item = MENU_ITEMS.find((candidate) => candidate.id === topic.id);
  const screen = t(`menu.items.${topic.id}`);
  const names = Object.fromEntries(topic.parts.map((part) => [part.id, t(part.label)]));
  const base = `info.topics.${topic.id}`;
  useEffect(() => {
    document.documentElement.scrollTop = 0;
    heading.current?.focus();
  }, [topic.id]);
  return (
    <article className="card info-article">
      <h1 ref={heading} tabIndex={-1}>
        {screen}
      </h1>
      <p className="info-lead">{t(`${base}.what`, names)}</p>
      <h2 id="h-info-touch">{t('info.touch')}</h2>
      <ul aria-labelledby="h-info-touch">
        {topic.parts.map((part) => (
          <li key={part.id}>{t(`${base}.parts.${part.id}`, names)}</li>
        ))}
      </ul>
      <h2 id="h-info-steps">{t('info.steps')}</h2>
      <ol aria-labelledby="h-info-steps">
        {Array.from({ length: topic.steps }, (_, index) => (
          <li key={index}>{t(`${base}.steps.${String(index + 1)}`, names)}</li>
        ))}
      </ol>
      <h2 id="h-info-example">{t('info.example')}</h2>
      <p>{t(`${base}.example`, names)}</p>
      <Link className="btn btn-secondary" to={item?.to ?? '/'}>
        <Icon name={item?.icon ?? 'info'} />
        {t('info.open', { app: screen })}
      </Link>
    </article>
  );
}

/** One screen of the menu explained: what you see, what you can tap, the steps and an example. */
export function ScreenTopic() {
  const { id = '' } = useParams();
  const topic = topicOf(id);
  return topic ? <Article topic={topic} /> : <InfoNotFound />;
}
