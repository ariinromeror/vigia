import { useTranslation } from 'react-i18next';
import { EnterButton } from './enter-button.tsx';
import { FaceIcon, KeyIcon } from './faro/faro-icons.tsx';

interface Props {
  busy: boolean;
  onStart: () => void;
  onUsePassword: () => void;
}

/** The first thing a visitor sees when some device has a face or fingerprint: one button and a way out. */
export function FaceEntry({ busy, onStart, onUsePassword }: Props) {
  const { t } = useTranslation();
  return (
    <div className="face">
      <p className="say">{t('login.say')}</p>
      <EnterButton
        type="button"
        busy={busy}
        icon={<FaceIcon />}
        detail={t('login.passkey.with')}
        face
        onClick={onStart}
      />
      <button type="button" className="faro-other" onClick={onUsePassword}>
        <KeyIcon />
        <span>{t('login.passkey.usePassword')}</span>
      </button>
    </div>
  );
}
