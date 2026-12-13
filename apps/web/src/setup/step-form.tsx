import { useEffect, useRef, type ReactNode, type SubmitEvent } from 'react';
import { WizardActions } from './wizard-actions.tsx';

interface Props {
  id: string;
  title: string;
  intro?: string | undefined;
  submitLabel: string;
  busy?: boolean;
  onSubmit: () => void;
  onBack?: (() => void) | undefined;
  onSkip?: (() => void) | undefined;
  /** The content holds its own forms, and forms cannot nest: the action bar then submits an empty twin. */
  bare?: boolean;
  children: ReactNode;
}

/** One wizard step: a card with a title, the fields, and the fixed action bar. Focus lands on the title. */
export function StepForm({
  id,
  title,
  intro,
  submitLabel,
  busy,
  onSubmit,
  onBack,
  onSkip,
  bare = false,
  children,
}: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (!busy) onSubmit();
  }

  const head = (
    <div className="page-head-text">
      <h2 id={`${id}-title`} ref={heading} tabIndex={-1}>
        {title}
      </h2>
      {intro && <p>{intro}</p>}
    </div>
  );

  return (
    <>
      <div className="wizard-body wizard-body--step">
        {bare ? (
          <>
            <form id={id} onSubmit={submit} />
            <div className="card wizard-step" role="group" aria-labelledby={`${id}-title`}>
              {head}
              {children}
            </div>
          </>
        ) : (
          <form
            id={id}
            className="card wizard-step"
            noValidate
            onSubmit={submit}
            aria-labelledby={`${id}-title`}
          >
            {head}
            {children}
          </form>
        )}
      </div>
      <WizardActions
        formId={id}
        submitLabel={submitLabel}
        busy={busy ?? false}
        onBack={onBack}
        onSkip={onSkip}
      />
    </>
  );
}
