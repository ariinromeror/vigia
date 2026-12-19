import { Navigate } from 'react-router';
import { useSession } from '../session/session-context.ts';
import { FaroLand } from './faro/faro-land.tsx';
import { FaroScene } from './faro/faro-scene.tsx';
import { useLamp } from './faro/use-lamp.ts';
import { LanguageButton } from './language-button.tsx';
import { LoginForm } from './login-form.tsx';

/** The sign-in screen: a lighthouse scene with the form on the headland next to it. */
export function LoginPage() {
  const { status } = useSession();
  const lamp = useLamp();
  if (status === 'authenticated') return <Navigate to="/" replace />;
  return (
    <main className={lamp.moving ? 'faro faro-moving' : 'faro'}>
      <FaroScene theme={lamp.theme} used={lamp.used} onFlip={lamp.flip}>
        <LanguageButton />
      </FaroScene>
      <div className="faro-land">
        <FaroLand />
        <LoginForm />
      </div>
    </main>
  );
}
