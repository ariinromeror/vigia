import { useTranslation } from 'react-i18next';
import { repairCommand, repairLink } from '@vigia/shared';
import { isDemo } from '../api/network.ts';
import { Icon } from '../icons/icon.tsx';
import { CommandNotice } from './command-notice.tsx';
import { useCommandCopy } from './use-command-copy.ts';
import { useTouchScreen } from './use-touch-screen.ts';

/** «Revisión a fondo»: opens Claude on the week report, or copies the command. A phone only copies. */
export function DeepReview() {
  const { t } = useTranslation();
  const touch = useTouchScreen();
  const { notice, copy, demoOpen } = useCommandCopy();
  return (
    <div className="deep-review">
      <div className="page-actions">
        {!touch && (
          <a
            className="btn btn-primary"
            href={isDemo() ? '#' : repairLink('week', null)}
            onClick={(event) => {
              if (!isDemo()) return;
              event.preventDefault();
              demoOpen();
            }}
          >
            <Icon name="wrench" />
            {t('repairs.deep')}
          </a>
        )}
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            copy(repairCommand('week'));
          }}
        >
          <Icon name="copy" />
          {t('repairs.command.copy')}
        </button>
      </div>
      <CommandNotice notice={notice} />
    </div>
  );
}
