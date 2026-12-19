import { useTranslation } from 'react-i18next';
import type { LoginFailure } from './login-errors.ts';
import { Notice } from './notice.tsx';

interface Props {
  expired: boolean;
  failure: LoginFailure | null;
}

function FailureNotice({ failure }: { failure: LoginFailure }) {
  const { t } = useTranslation();
  switch (failure.kind) {
    case 'invalid':
      return (
        <Notice tone="bad" icon="bad" title={t('login.failure.invalid.title')}>
          {t('login.failure.invalid.body')}
        </Notice>
      );
    case 'locked':
      return (
        <Notice tone="bad" icon="bad" title={t('login.failure.locked.title')}>
          {t('login.failure.locked.body', { count: failure.minutes })}
        </Notice>
      );
    case 'rate-limited':
      return (
        <Notice tone="bad" icon="bad" title={t('login.failure.rateLimited.title')}>
          {t('login.failure.rateLimited.body')}
        </Notice>
      );
    case 'passkey':
      return (
        <Notice tone="bad" icon="bad" title={t('login.failure.passkey.title')}>
          {t('login.failure.passkey.body')}
        </Notice>
      );
    case 'passkey-unknown':
      return (
        <Notice tone="bad" icon="bad" title={t('login.failure.passkeyUnknown.title')}>
          {t('login.failure.passkeyUnknown.body')}
        </Notice>
      );
    case 'generic':
      return (
        <Notice tone="bad" icon="bad" title={t('login.failure.generic.title')}>
          {t('login.failure.generic.body')}
        </Notice>
      );
  }
}

export function LoginNotices({ expired, failure }: Props) {
  const { t } = useTranslation();
  if (failure) return <FailureNotice failure={failure} />;
  if (!expired) return null;
  return (
    <Notice tone="info" icon="info" title={t('login.expired.title')}>
      {t('login.expired.body')}
    </Notice>
  );
}
