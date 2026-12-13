import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';
import { LanguageSwitch } from '../preferences/language-switch.tsx';
import { ThemeSwitch } from '../preferences/theme-switch.tsx';
import { useSession } from '../session/session-context.ts';
import { SetupStepper } from './setup-stepper.tsx';
import { StepAddress } from './step-address.tsx';
import { StepAiKey } from './step-ai-key.tsx';
import { StepCode } from './step-code.tsx';
import { StepDone } from './step-done.tsx';
import { StepPhone } from './step-phone.tsx';
import { StepTotp } from './step-totp.tsx';
import { StepUser, type Account } from './step-user.tsx';
import { StepWatcher } from './step-watcher.tsx';
import { useSetupPhase } from './use-setup-phase.ts';

const EMPTY: Account = { username: '', password: '', sent: null };
/** Index of the first step that needs the normal session (the user exists from here on). */
const FIRST_SIGNED_IN = 3;

/** /setup: first-time wizard. The server's phase says where to start; `step` says where we are in it. */
export function SetupPage() {
  const { t } = useTranslation();
  const { state, reload } = useSetupPhase();
  const { status } = useSession();
  const [step, setStep] = useState(0);
  const [account, setAccount] = useState<Account>(EMPTY);
  // The server says "open" while a code is valid, even if this browser holds no wizard session yet.
  // The first step then finds out (SETUP_LOCKED) and the code screen comes back.
  const [locked, setLocked] = useState(false);
  const go = (to: number) => () => {
    setStep(to);
  };
  const relock = useCallback(() => {
    setStep(0);
    setAccount(EMPTY);
    setLocked(true);
  }, []);
  const unlocked = useCallback(() => {
    setLocked(false);
    reload();
  }, [reload]);

  if (state.status === 'ready' && state.phase === 'done') {
    return <Navigate to={status === 'authenticated' ? '/' : '/login'} replace />;
  }
  if (state.status === 'ready' && state.phase === 'finishing' && status === 'anonymous') {
    return <Navigate to="/login" replace />;
  }
  const serverPhase = state.status === 'ready' ? state.phase : null;
  const phase =
    locked && (serverPhase === 'open' || serverPhase === 'needs-code') ? 'needs-code' : serverPhase;
  const current = phase === 'finishing' ? Math.max(step, FIRST_SIGNED_IN) : step;

  return (
    <div className="wizard-page">
      <header className="wizard-top">
        <span className="brand-name">{t('app.name')}</span>
        <span className="auth-prefs auth-prefs--row">
          <LanguageSwitch />
          <ThemeSwitch />
        </span>
      </header>
      <div className="wizard-body wizard-head">
        <div className="page-head-text">
          <h1>{t('setup.title')}</h1>
          <p>{t('setup.intro')}</p>
        </div>
        {phase === 'open' || phase === 'finishing' ? <SetupStepper current={current} /> : null}
      </div>
      {state.status === 'loading' && (
        <p className="wizard-body" role="status">
          {t('session.checking')}
        </p>
      )}
      {state.status === 'failed' && (
        <div className="wizard-body">
          <div className="card wizard-step">
            <p role="alert">
              {t(state.notPrivate ? 'setup.errors.SETUP_NOT_PRIVATE' : 'setup.errors.stateFailed')}
            </p>
            <button type="button" className="btn btn-secondary" onClick={reload}>
              {t('setup.actions.retry')}
            </button>
          </div>
        </div>
      )}
      {phase === 'needs-code' && <StepCode onUnlocked={unlocked} />}
      {(phase === 'open' || phase === 'finishing') && (
        <>
          {current === 0 && <StepAddress onNext={go(1)} onLocked={relock} />}
          {current === 1 && (
            <StepUser
              account={account}
              onChange={setAccount}
              onBack={go(0)}
              onNext={go(2)}
              onLocked={relock}
            />
          )}
          {current === 2 && <StepTotp onBack={go(1)} onNext={go(3)} onLocked={relock} />}
          {current === 3 && <StepAiKey onNext={go(4)} />}
          {current === 4 && <StepPhone onBack={go(3)} onNext={go(5)} />}
          {current === 5 && <StepWatcher onBack={go(4)} onNext={go(6)} />}
          {current === 6 && <StepDone onBack={go(5)} />}
        </>
      )}
    </div>
  );
}
