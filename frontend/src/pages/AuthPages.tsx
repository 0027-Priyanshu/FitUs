import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, MailCheck } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { useAuth } from '@/features/auth/AuthContext'
import { ApiError } from '@/services/apiClient'
import { fitusApi } from '@/services/fitusApi'
import { useFitUsStore } from '@/store/useFitUsStore'

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

const registerSchema = z
  .object({
    fullName: z.string().min(2, 'Enter your full name').max(100),
    email: z.string().email('Enter a valid email address'),
    password: z
      .string()
      .min(10, 'Use at least 10 characters (Phase 1 security policy)')
      .max(128)
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  })

const forgotSchema = z.object({
  email: z.string().email('Enter a valid email address'),
})

const resetSchema = z
  .object({
    password: z
      .string()
      .min(10, 'Use at least 10 characters')
      .max(128)
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  })

function FormErrorBanner({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <div
      role="alert"
      className="mb-4 flex items-start gap-2 rounded-xl border border-danger/35 bg-danger/10 p-3 text-xs text-danger"
    >
      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  )
}

function PasswordInput({
  id,
  placeholder,
  error,
  registration,
}: {
  id: string
  placeholder: string
  error?: string
  registration: ReturnType<ReturnType<typeof useForm>['register']>
}) {
  const [visible, setVisible] = useState(false)
  return (
    <div>
      <div className="relative">
        <Input
          id={id}
          type={visible ? 'text' : 'password'}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          className="pr-10"
          {...registration}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-secondary hover:text-primary"
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  )
}

function getApiMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.errors.length > 0) {
      return err.errors.map((e) => `${e.field}: ${e.message}`).join(' • ')
    }
    return err.detail || err.title
  }
  return fallback
}

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuth()
  const pushToast = useFitUsStore((s) => s.pushToast)
  const [apiError, setApiError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    if (loading) return
    setApiError(null)
    setLoading(true)
    try {
      const me = await login(values.email, values.password)
      pushToast({
        title: `Welcome back, ${me.displayName ?? me.email}`,
        variant: 'lime',
      })
      const redirectTo = (location.state as { from?: string } | null)?.from
      if (!me.onboardingCompleted) {
        navigate('/onboarding', { replace: true })
      } else {
        navigate(redirectTo && redirectTo !== '/login' ? redirectTo : '/dashboard', { replace: true })
      }
    } catch (err) {
      setApiError(getApiMessage(err, 'Unable to sign in. Please verify the backend is running.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="p-6 sm:p-7 border-border-strong">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Welcome back</h1>
        <p className="mt-1 text-xs text-secondary">
          Sign in to your FitUs account.
        </p>
      </div>

      <FormErrorBanner message={apiError} />

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <Label htmlFor="login-email">Email</Label>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={Boolean(form.formState.errors.email)}
            {...form.register('email')}
          />
          {form.formState.errors.email && (
            <p className="mt-1 text-xs text-danger">{form.formState.errors.email.message}</p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <Label htmlFor="login-password" className="mb-0">Password</Label>
            <Link to="/forgot-password" className="text-xs font-medium text-lime hover:underline">
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="login-password"
            placeholder="Enter password"
            error={form.formState.errors.password?.message}
            registration={form.register('password') as never}
          />
        </div>

        <Button type="submit" variant="lime" size="lg" className="w-full" disabled={loading}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Sign In
        </Button>
      </form>

      <p className="mt-5 text-center text-xs text-secondary">
        New to FitUs?{' '}
        <Link to="/register" className="font-semibold text-lime hover:underline">
          Create an account
        </Link>
      </p>
    </Card>
  )
}

export function RegisterPage() {
  const navigate = useNavigate()
  const pushToast = useFitUsStore((s) => s.pushToast)
  const [apiError, setApiError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const form = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', password: '', confirmPassword: '' },
  })

  const pwd = form.watch('password') ?? ''
  const strength = [pwd.length >= 10, /[A-Z]/.test(pwd), /[0-9]/.test(pwd), /[^A-Za-z0-9]/.test(pwd)].filter(Boolean).length

  const onSubmit = async (values: z.infer<typeof registerSchema>) => {
    if (loading) return
    setApiError(null)
    setLoading(true)
    try {
      await fitusApi.auth.register({
        displayName: values.fullName.trim(),
        email: values.email.trim(),
        password: values.password,
      })
      pushToast({
        title: 'Account created',
        description: 'Check your email (or Mailpit locally) for your verification link.',
        variant: 'lime',
      })
      navigate(`/verify-email?email=${encodeURIComponent(values.email.trim())}`)
    } catch (err) {
      setApiError(getApiMessage(err, 'Registration failed. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="p-6 sm:p-7 border-border-strong">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Create your account</h1>
        <p className="mt-1 text-xs text-secondary">
          Start your personalized fitness journey.
        </p>
      </div>

      <FormErrorBanner message={apiError} />

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <Label htmlFor="reg-name">Full Name</Label>
          <Input id="reg-name" autoComplete="name" placeholder="Aarav Sharma" {...form.register('fullName')} />
          {form.formState.errors.fullName && (
            <p className="mt-1 text-xs text-danger">{form.formState.errors.fullName.message}</p>
          )}
        </div>

        <div>
          <Label htmlFor="reg-email">Email</Label>
          <Input id="reg-email" type="email" autoComplete="email" placeholder="you@example.com" {...form.register('email')} />
          {form.formState.errors.email && (
            <p className="mt-1 text-xs text-danger">{form.formState.errors.email.message}</p>
          )}
        </div>

        <div>
          <Label htmlFor="reg-password">Password</Label>
          <PasswordInput
            id="reg-password"
            placeholder="Min. 10 characters, uppercase & number"
            error={form.formState.errors.password?.message}
            registration={form.register('password') as never}
          />
          <div className="mt-2 space-y-1">
            <div
              className="flex gap-1.5"
              role="meter"
              aria-label="Password strength"
              aria-valuemin={0}
              aria-valuemax={4}
              aria-valuenow={strength}
            >
              {[1, 2, 3, 4].map((level) => (
                <div
                  key={level}
                  className={`h-1 flex-1 rounded-full transition-colors ${
                    strength >= level
                      ? strength >= 3
                        ? 'bg-lime'
                        : 'bg-amber-accent'
                      : 'bg-elevated'
                  }`}
                />
              ))}
            </div>
            <p className="text-[11px] text-muted" role="status">
              Password strength:{' '}
              <span
                className={
                  strength >= 3
                    ? 'text-lime font-semibold'
                    : strength >= 2
                      ? 'text-amber-accent font-semibold'
                      : 'text-secondary font-medium'
                }
              >
                {strength === 0
                  ? 'Empty'
                  : strength === 1
                    ? 'Weak'
                    : strength === 2
                      ? 'Fair'
                      : strength === 3
                        ? 'Good'
                        : 'Strong'}
              </span>
            </p>
          </div>
        </div>

        <div>
          <Label htmlFor="reg-confirm">Confirm Password</Label>
          <PasswordInput
            id="reg-confirm"
            placeholder="Re-enter password"
            error={form.formState.errors.confirmPassword?.message}
            registration={form.register('confirmPassword') as never}
          />
        </div>

        <Button type="submit" variant="lime" size="lg" className="w-full" disabled={loading}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Create Account
        </Button>
      </form>

      <p className="mt-5 text-center text-xs text-secondary">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-lime hover:underline">
          Log in
        </Link>
      </p>
    </Card>
  )
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const form = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
  })

  const onSubmit = async (values: z.infer<typeof forgotSchema>) => {
    if (loading) return
    setApiError(null)
    setLoading(true)
    try {
      await fitusApi.auth.forgotPassword(values.email.trim())
      setSent(true)
    } catch (err) {
      setApiError(getApiMessage(err, 'Could not submit reset request.'))
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <Card className="p-6 sm:p-7 border-border-strong text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-soft text-lime">
          <MailCheck className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold">Check your inbox</h1>
        <p className="text-xs text-secondary leading-relaxed">
          If an account matches that email, a single-use password reset link has been sent (check Mailpit at localhost:8025 in local development).
        </p>
        <Button variant="lime" asChild className="w-full">
          <Link to="/login">Back to Login</Link>
        </Button>
      </Card>
    )
  }

  return (
    <Card className="p-6 sm:p-7 border-border-strong">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Forgot password</h1>
        <p className="mt-1 text-xs text-secondary">
          Enter your email and we&apos;ll send a reset link if an account exists.
        </p>
      </div>
      <FormErrorBanner message={apiError} />
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <Label htmlFor="forgot-email">Email</Label>
          <Input id="forgot-email" type="email" placeholder="you@example.com" {...form.register('email')} />
          {form.formState.errors.email && (
            <p className="mt-1 text-xs text-danger">{form.formState.errors.email.message}</p>
          )}
        </div>
        <Button type="submit" variant="lime" size="lg" className="w-full" disabled={loading}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Send Reset Link
        </Button>
      </form>
      <p className="mt-5 text-center text-xs">
        <Link to="/login" className="text-secondary hover:text-primary">← Back to Login</Link>
      </p>
    </Card>
  )
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const [done, setDone] = useState(false)
  const [loading, setLoading] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const form = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
  })

  const onSubmit = async (values: z.infer<typeof resetSchema>) => {
    if (loading) return
    if (!token) {
      setApiError('Missing password reset token. Open the full link from your email.')
      return
    }
    setApiError(null)
    setLoading(true)
    try {
      await fitusApi.auth.resetPassword(token, values.password)
      setDone(true)
    } catch (err) {
      setApiError(getApiMessage(err, 'Reset link is invalid or expired.'))
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <Card className="p-6 sm:p-7 border-border-strong text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-accent/15 text-emerald-accent">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold">Password updated</h1>
        <p className="text-xs text-secondary">
          All previous sessions have been signed out. Log in with your new password.
        </p>
        <Button variant="lime" asChild className="w-full">
          <Link to="/login">Return to Login</Link>
        </Button>
      </Card>
    )
  }

  return (
    <Card className="p-6 sm:p-7 border-border-strong">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Set a new password</h1>
        <p className="mt-1 text-xs text-secondary">Choose a strong passphrase for your account.</p>
      </div>
      <FormErrorBanner message={apiError ?? (!token ? 'Missing reset token in URL.' : null)} />
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <Label htmlFor="reset-pwd">New Password</Label>
          <PasswordInput
            id="reset-pwd"
            placeholder="Min. 10 characters, uppercase & number"
            error={form.formState.errors.password?.message}
            registration={form.register('password') as never}
          />
        </div>
        <div>
          <Label htmlFor="reset-confirm">Confirm New Password</Label>
          <PasswordInput
            id="reset-confirm"
            placeholder="Re-enter new password"
            error={form.formState.errors.confirmPassword?.message}
            registration={form.register('confirmPassword') as never}
          />
        </div>
        <Button type="submit" variant="lime" size="lg" className="w-full" disabled={loading || !token}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Update Password
        </Button>
      </form>
    </Card>
  )
}

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const emailParam = searchParams.get('email') ?? ''
  const pushToast = useFitUsStore((s) => s.pushToast)

  const [status, setStatus] = useState<'idle' | 'verifying' | 'success' | 'error'>(
    token ? 'verifying' : 'idle',
  )
  const [message, setMessage] = useState<string>('')
  const [resendEmail, setResendEmail] = useState(emailParam)
  const [resending, setResending] = useState(false)

  useEffect(() => {
    if (!token) return
    let cancelled = false
    const verify = async () => {
      try {
        const res = await fitusApi.auth.verifyEmail(token)
        if (!cancelled) {
          setStatus('success')
          setMessage(res.message)
        }
      } catch (err) {
        if (!cancelled) {
          setStatus('error')
          setMessage(getApiMessage(err, 'Verification link is invalid or expired.'))
        }
      }
    }
    void verify()
    return () => {
      cancelled = true
    }
  }, [token])

  const handleResend = async () => {
    if (!resendEmail.trim() || resending) return
    setResending(true)
    try {
      await fitusApi.auth.resendVerification(resendEmail.trim())
      pushToast({
        title: 'Verification email requested',
        description: 'Check your inbox (or Mailpit locally) if an unverified account matches.',
        variant: 'lime',
      })
    } catch (err) {
      pushToast({
        title: 'Could not resend email',
        description: getApiMessage(err, 'Please try again later.'),
        variant: 'danger',
      })
    } finally {
      setResending(false)
    }
  }

  return (
    <Card className="p-6 sm:p-7 border-border-strong text-center space-y-4">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-soft text-purple-bright ring-1 ring-purple/30">
        {status === 'verifying' ? (
          <Loader2 className="h-7 w-7 animate-spin" />
        ) : status === 'success' ? (
          <CheckCircle2 className="h-7 w-7 text-lime" />
        ) : status === 'error' ? (
          <AlertCircle className="h-7 w-7 text-danger" />
        ) : (
          <MailCheck className="h-7 w-7" />
        )}
      </div>

      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight">
          {status === 'verifying'
            ? 'Verifying your email...'
            : status === 'success'
              ? 'Email verified!'
              : status === 'error'
                ? 'Verification failed'
                : 'Verify your email'}
        </h1>
        <p className="text-xs text-secondary leading-relaxed">
          {message ||
            'Open the verification link sent to your email address (check Mailpit at localhost:8025 in local development).'}
        </p>
      </div>

      {status === 'success' ? (
        <Button variant="lime" asChild className="w-full">
          <Link to="/login">Sign In to FitUs</Link>
        </Button>
      ) : (
        <div className="space-y-2.5 pt-2 text-left">
          <div>
            <Label htmlFor="resend-email">Resend verification link</Label>
            <Input
              id="resend-email"
              type="email"
              placeholder="you@example.com"
              value={resendEmail}
              onChange={(e) => setResendEmail(e.target.value)}
            />
          </div>
          <Button variant="surface" onClick={handleResend} disabled={resending} className="w-full">
            {resending && <Loader2 className="h-4 w-4 animate-spin" />}
            Resend Verification Email
          </Button>
          <Button variant="ghost" asChild className="w-full">
            <Link to="/login">Back to Login</Link>
          </Button>
        </div>
      )}
    </Card>
  )
}
