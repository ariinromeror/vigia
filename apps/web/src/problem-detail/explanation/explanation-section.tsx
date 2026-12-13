import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SegmentedControl } from '../../preferences/segmented-control.tsx';
import { ExplanationText } from './explanation-text.tsx';
import { useExplanation } from './use-explanation.ts';

interface Props {
  problemId: string;
}

type Level = 'simple' | 'technical';

/** "Qué está pasando": the AI explanation in two levels, with its waiting, no-quota and off states. */
export function ExplanationSection({ problemId }: Props) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  const [level, setLevel] = useState<Level>('simple');
  const lang = i18n.language.startsWith('en') ? 'en' : 'es';
  const { answer, failed, ask } = useExplanation(problemId, lang);
  const status = answer?.status;

  return (
    <section className="card explain" aria-labelledby={headingId}>
      <div className="explain-head">
        <h2 className="chart-title" id={headingId}>
          {t('problemDetail.explanation.title')}
        </h2>
        {status === 'ready' && (
          <SegmentedControl
            label={t('problemDetail.explanation.howLabel')}
            value={level}
            options={[
              { value: 'simple', label: t('problemDetail.explanation.simple') },
              { value: 'technical', label: t('problemDetail.explanation.technical') },
            ]}
            onChange={(value) => {
              setLevel(value === 'technical' ? 'technical' : 'simple');
            }}
          />
        )}
      </div>
      {failed && <p role="alert">{t('problemDetail.explanation.loadFailed')}</p>}
      {!failed && answer === null && <p role="status">{t('problemDetail.explanation.loading')}</p>}
      {status === 'ready' && answer?.explanation && (
        <>
          <ExplanationText text={answer.explanation[level]} />
          <p className="meta">
            {t('problemDetail.explanation.foot', {
              provider: answer.explanation.provider,
              confidence: t(`problemDetail.explanation.confidence.${answer.explanation.confidence}`, {
                defaultValue: answer.explanation.confidence,
              }),
            })}
          </p>
        </>
      )}
      {status !== undefined && status !== 'ready' && (
        <div role="status">
          <p>{t(`problemDetail.explanation.${status}`)}</p>
          {status === 'pending' && (
            <button type="button" className="btn btn-secondary" onClick={ask}>
              {t('problemDetail.explanation.ask', { language: lang === 'en' ? 'English' : 'Español' })}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
