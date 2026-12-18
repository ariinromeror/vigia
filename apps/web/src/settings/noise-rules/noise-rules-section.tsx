import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { NoiseRuleView } from '@vigia/shared';
import { CodeDialog } from '../../code-dialog/code-dialog.tsx';
import { NoiseRuleRow } from './noise-rule-row.tsx';
import { RemoveNoiseDialog } from './remove-noise-dialog.tsx';
import { useNoiseRules } from './use-noise-rules.ts';

/** Settings > Reglas de ruido: approve (one code for several), reject and remove the rules that quiet errors. */
export function NoiseRulesSection() {
  const { t } = useTranslation();
  const { rules, failed, actionFailed, reload, approve, reject, remove } = useNoiseRules();
  const [picked, setPicked] = useState<string[]>([]);
  const [asking, setAsking] = useState(false);
  const [removing, setRemoving] = useState<NoiseRuleView | null>(null);
  const [busy, setBusy] = useState(false);
  const all = rules ?? [];
  const pending = all.filter((rule) => rule.status === 'proposed');
  const active = all.filter((rule) => rule.status === 'active');
  // Only ticks that still point at a waiting rule count (a reload may have taken one away).
  const ticked = pending.filter((rule) => picked.includes(rule.id)).map((rule) => rule.id);

  const toggle = (id: string) => {
    setPicked((now) => (now.includes(id) ? now.filter((one) => one !== id) : [...now, id]));
  };
  const confirmRemove = () => {
    if (!removing) return;
    setBusy(true);
    remove(removing.id)
      .then(() => {
        setRemoving(null);
      })
      .catch(() => undefined)
      .finally(() => {
        setBusy(false);
      });
  };

  return (
    <section className="set-section" aria-labelledby="h-noise">
      <h2 className="chart-title" id="h-noise">
        {t('settings.noise.heading')}
      </h2>
      <p>{t('settings.noise.intro')}</p>
      {failed && (
        <div className="state state--error" role="alert">
          <p>{t('settings.loadFailed')}</p>
          <button type="button" className="btn btn-secondary" onClick={reload}>
            {t('settings.noise.retry')}
          </button>
        </div>
      )}
      {actionFailed && removing === null && (
        <p className="field-error" role="alert">
          {t('settings.noise.failed')}
        </p>
      )}
      {rules !== null && all.length === 0 && <p>{t('settings.noise.empty')}</p>}
      {pending.length > 0 && (
        <>
          <h3 className="set-row-title">{t('settings.noise.pending')}</h3>
          <div className="card set-list">
            {pending.map((rule) => (
              <NoiseRuleRow
                key={rule.id}
                rule={rule}
                lead={
                  <label className="noise-pick">
                    <input
                      type="checkbox"
                      checked={ticked.includes(rule.id)}
                      aria-label={t('settings.noise.select', { subject: rule.subject })}
                      onChange={() => {
                        toggle(rule.id);
                      }}
                    />
                  </label>
                }
              >
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => void reject(rule.id).catch(() => undefined)}
                >
                  {t('settings.noise.reject')}
                </button>
              </NoiseRuleRow>
            ))}
            <div className="set-foot">
              <button
                type="button"
                className="btn btn-primary"
                disabled={ticked.length === 0}
                onClick={() => {
                  setAsking(true);
                }}
              >
                {t('settings.noise.approve')}
              </button>
            </div>
          </div>
        </>
      )}
      {active.length > 0 && (
        <>
          <h3 className="set-row-title">{t('settings.noise.active')}</h3>
          <div className="card set-list">
            {active.map((rule) => (
              <NoiseRuleRow key={rule.id} rule={rule}>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => {
                    setRemoving(rule);
                  }}
                >
                  {t('settings.noise.remove')}
                </button>
              </NoiseRuleRow>
            ))}
          </div>
        </>
      )}
      {asking && (
        <CodeDialog
          title={t('settings.noise.approveTitle', { count: ticked.length })}
          text={t('settings.noise.approveText')}
          confirmLabel={t('settings.noise.approve')}
          onConfirm={async (code) => {
            await approve(ticked, code);
            setPicked([]);
          }}
          onClose={() => {
            setAsking(false);
          }}
        />
      )}
      {removing && (
        <RemoveNoiseDialog
          pattern={removing.pattern}
          busy={busy}
          failed={actionFailed}
          onCancel={() => {
            setRemoving(null);
          }}
          onConfirm={confirmRemove}
        />
      )}
    </section>
  );
}
