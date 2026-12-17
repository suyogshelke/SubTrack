import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Activity, ArrowLeft, Building2, Eye, EyeOff, UserCheck } from 'lucide-react';
import { z } from 'zod';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { loginSchema, signupSchema } from '@/lib/validators';
import { hasRemoteBackend } from '@/services/api';
import { useWorkspaceStore } from '@/store/workspaceStore';

type AuthMode = 'login' | 'signup' | 'forgot';

export function AuthPage({ initialMode = 'login' }: { initialMode?: AuthMode }) {
  const navigate = useNavigate();
  const signInDemo = useWorkspaceStore((s) => s.signInDemo);
  const loginWithBackend = useWorkspaceStore((s) => s.loginWithBackend);
  const registerWithBackend = useWorkspaceStore((s) => s.registerWithBackend);
  const demoWithBackend = useWorkspaceStore((s) => s.demoWithBackend);
  const pushToast = useWorkspaceStore((s) => s.pushToast);

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [showPass, setShowPass] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loginForm = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: 'aarav@subtrack.io', password: 'Password123' },
  });

  const signupForm = useForm<z.infer<typeof signupSchema>>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phoneNumber: '',
      password: '',
      accountType: 'PERSONAL',
      organizationName: '',
    },
  });

  const handleLogin = loginForm.handleSubmit(async (data) => {
    if (hasRemoteBackend()) {
      setSubmitting(true);
      try {
        await loginWithBackend(data.email, data.password);
        pushToast({ title: 'Signed in to SubTrack API', variant: 'success' });
        navigate('/app/dashboard');
        return;
      } catch (err) {
        pushToast({
          title: 'Sign in failed',
          description: err instanceof Error ? err.message : 'Check your credentials',
          variant: 'danger',
        });
      } finally {
        setSubmitting(false);
      }
      return;
    }
    signInDemo('PERSONAL', data.email.split('@')[0], data.email);
    pushToast({ title: 'Welcome back to SubTrack', variant: 'success' });
    navigate('/app/dashboard');
  });

  const handleSignup = signupForm.handleSubmit(async (data) => {
    const env = data.accountType;
    if (hasRemoteBackend()) {
      setSubmitting(true);
      try {
        await registerWithBackend(data);
        pushToast({ title: `Account created in PostgreSQL`, variant: 'success' });
        navigate(env === 'BUSINESS' ? '/app/business/dashboard' : '/app/dashboard');
        return;
      } catch (err) {
        pushToast({
          title: 'Registration failed',
          description: err instanceof Error ? err.message : 'Unable to register',
          variant: 'danger',
        });
      } finally {
        setSubmitting(false);
      }
      return;
    }
    signInDemo(env, data.fullName, data.email);
    pushToast({
      title: `Created ${env === 'BUSINESS' ? 'Business' : 'Personal'} workspace`,
      variant: 'success',
    });
    navigate(env === 'BUSINESS' ? '/app/business/dashboard' : '/app/dashboard');
  });

  const handleDemo = async (env: 'PERSONAL' | 'BUSINESS') => {
    if (hasRemoteBackend()) {
      setSubmitting(true);
      try {
        await demoWithBackend(env);
        navigate(env === 'BUSINESS' ? '/app/business/dashboard' : '/app/dashboard');
        return;
      } catch {
        // Fallback to local demo mode if API is unreachable
      } finally {
        setSubmitting(false);
      }
    }
    signInDemo(env);
    navigate(env === 'BUSINESS' ? '/app/business/dashboard' : '/app/dashboard');
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[var(--bg-primary)] px-4 py-12">
      <div className="hero-aura pointer-events-none fixed inset-0" />

      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to overview
          </Link>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-secondary)] text-[#090B14]">
              <Activity className="h-4 w-4" />
            </div>
            <span className="font-display text-lg font-bold">SubTrack</span>
          </div>
        </div>

        <GlassCard padding="lg">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold">
                {mode === 'login'
                  ? 'Sign in to SubTrack'
                  : mode === 'signup'
                    ? 'Create your SubTrack account'
                    : 'Reset password'}
              </h1>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {mode === 'forgot'
                  ? 'Receive a single-use verification link via email.'
                  : 'Access personal subscriptions or organization SaaS governance.'}
              </p>
            </div>
            <Badge variant="accent">JWT Ready</Badge>
          </div>

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Email address
                </label>
                <input
                  type="email"
                  {...loginForm.register('email')}
                  className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent-primary)]"
                />
                {loginForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-[var(--color-danger)]">
                    {loginForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setMode('forgot')}
                    className="text-xs text-[var(--accent-primary)] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    {...loginForm.register('password')}
                    className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3.5 py-2.5 pr-10 text-sm outline-none focus:border-[var(--accent-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label="Toggle password visibility"
                    className="absolute right-3 top-2.5 text-[var(--text-secondary)]"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {loginForm.formState.errors.password && (
                  <p className="mt-1 text-xs text-[var(--color-danger)]">
                    {loginForm.formState.errors.password.message}
                  </p>
                )}
              </div>

              <Button type="submit" className="w-full">
                Sign In
              </Button>
            </form>
          )}

          {mode === 'signup' && (
            <form onSubmit={handleSignup} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Full name
                </label>
                <input
                  type="text"
                  placeholder="Riya Kapoor"
                  {...signupForm.register('fullName')}
                  className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent-primary)]"
                />
                {signupForm.formState.errors.fullName && (
                  <p className="mt-1 text-xs text-[var(--color-danger)]">
                    {signupForm.formState.errors.fullName.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Work or personal email
                </label>
                <input
                  type="email"
                  placeholder="riya@company.in"
                  {...signupForm.register('email')}
                  className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent-primary)]"
                />
                {signupForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-[var(--color-danger)]">
                    {signupForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Mobile number <span className="text-[var(--text-muted)]">(optional)</span>
                </label>
                <input
                  type="tel"
                  placeholder="+91 98765 43210"
                  {...signupForm.register('phoneNumber')}
                  className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent-primary)]"
                />
                {signupForm.formState.errors.phoneNumber && (
                  <p className="mt-1 text-xs text-[var(--color-danger)]">
                    {signupForm.formState.errors.phoneNumber.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Password
                </label>
                <input
                  type="password"
                  placeholder="Min 8 chars, 1 uppercase, 1 number"
                  {...signupForm.register('password')}
                  className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent-primary)]"
                />
                {signupForm.formState.errors.password && (
                  <p className="mt-1 text-xs text-[var(--color-danger)]">
                    {signupForm.formState.errors.password.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Workspace Mode
                </label>
                <select
                  {...signupForm.register('accountType')}
                  className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent-primary)]"
                >
                  <option value="PERSONAL">Personal Subscription Management</option>
                  <option value="BUSINESS">Business SaaS Organization</option>
                </select>
              </div>

              <Button type="submit" className="w-full">
                Create Account
              </Button>
            </form>
          )}

          {mode === 'forgot' && (
            <div className="space-y-4">
              {resetSent ? (
                <div className="rounded-xl border border-[var(--color-success)]/40 bg-[var(--color-success)]/10 p-4 text-xs text-[var(--text-primary)]">
                  Reset instructions dispatched (demo preview). Check your inbox or return to sign in.
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setResetSent(true);
                  }}
                  className="space-y-4"
                >
                  <input
                    type="email"
                    required
                    placeholder="Enter account email"
                    className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--input-bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent-primary)]"
                  />
                  <Button type="submit" className="w-full">
                    Send Reset Link
                  </Button>
                </form>
              )}
              <Button variant="ghost" className="w-full" onClick={() => setMode('login')}>
                Back to Sign In
              </Button>
            </div>
          )}

          {/* One-Click Demo Entry */}
          <div className="mt-6 border-t border-[var(--glass-border)] pt-5">
            <div className="mb-2.5 text-center text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Instant Prototype Demo Access
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                variant="secondary"
                size="sm"
                disabled={submitting}
                onClick={() => void handleDemo('PERSONAL')}
              >
                <UserCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                Personal Demo
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={submitting}
                onClick={() => void handleDemo('BUSINESS')}
              >
                <Building2 className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                Business Demo
              </Button>
            </div>
          </div>

          <div className="mt-5 text-center text-xs text-[var(--text-secondary)]">
            {mode === 'login' ? (
              <>
                New to SubTrack?{' '}
                <button
                  type="button"
                  onClick={() => setMode('signup')}
                  className="font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}

