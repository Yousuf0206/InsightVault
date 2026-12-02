import { Suspense } from 'react';

import { LoginForm } from './login-form';

const NOTICES: Record<string, string> = {
  'not-an-editor': 'This account does not have CMS access.',
};

// Only the notice depends on the request (searchParams), so only it streams in. The form is
// part of the static shell and is never swapped out, so typing during load isn't lost.
async function Notice({ searchParams }: { searchParams: PageProps<'/login'>['searchParams'] }) {
  const { error } = await searchParams;
  const notice = typeof error === 'string' ? NOTICES[error] : undefined;
  if (!notice) return null;
  return (
    <p role="alert" className="error-text">
      {notice}
    </p>
  );
}

export default function LoginPage(props: PageProps<'/login'>) {
  return (
    <main className="auth-page">
      <div className="card auth-card">
        <h1>InsightVault CMS</h1>
        <p className="muted">Sign in with your editor account.</p>
        <Suspense fallback={null}>
          <Notice searchParams={props.searchParams} />
        </Suspense>
        <LoginForm />
      </div>
    </main>
  );
}
