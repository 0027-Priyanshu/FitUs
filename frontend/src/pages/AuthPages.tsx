import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CheckCircle2, Eye, EyeOff, Loader2, MailCheck } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { useFitUsStore } from '@/store/useFitUsStore'

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

const registerSchema = z
  .object({
    fullName: z.string().min(2, 'Enter your full name'),
    email: z.string().email('Enter a valid email address'),
    password: z
      .string()
      .min(10, 'Use at least 10 characters (Phase 1 security policy)')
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
    password: z.string().min(10, 'Use at least 10 characters'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  })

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

export function LoginPage() {
  const navigate = useNavigate()
  const pushToast = useFitUsStore((s) => s.pushToast)
  const [loading, setLoading] = useState(false)
  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    setLoading(true)
    await new Promise((r) => setTimeout(r, 600))
    setLoading(false)
    pushToast({
      title: 'UI Preview Only',
      description: `Validation passed for ${values.email}. Real login connects in Phase 3.`,
      variant: 'purple',
    })
    navigate('/dashboard')
  }

  return (
    <Card className="p-6 sm:p-7 border-border-strong">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Welcome back</h1>
        <p className="mt-1 text-xs text-secondary">
          Sign in to preview your FitUs workspace.
        </p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <Label htmlFor="login-email">Email</Label>
          <Input
            id="login-email"
            type="email"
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
          Continue to Dashboard Preview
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
  const [loading, setLoading] = useState(false)
  const form = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', password: '', confirmPassword: '' },
  })

  const pwd = form.watch('password') ?? ''
  const strength = [pwd.length >= 10, /[A-Z]/.test(pwd), /[0-9]/.test(pwd), /[^A-Za-z0-9]/.test(pwd)].filter(Boolean).length

  const onSubmit = async (values: z.infer<typeof registerSchema>) => {
    setLoading(true)
    await new Promise((r) => setTimeout(r, 650))
    setLoading(false)
    pushToast({
      title: 'Registration UI Validated',
      description: `No real account was created for ${values.email} (Phase 3 backend pending).`,
      variant: 'lime',
    })
    navigate('/verify-email')
  }

  return (
    <Card className="p-6 sm:p-7 border-border-strong">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Create your account</h1>
        <p className="mt-1 text-xs text-secondary">
          Start your personalized fitness journey.
        </p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <Label htmlFor="reg-name">Full Name</Label>
          <Input id="reg-name" placeholder="Aarav Sharma" {...form.register('fullName')} />
          {form.formState.errors.fullName && (
            <p className="mt-1 text-xs text-danger">{form.formState.errors.fullName.message}</p>
          )}
        </div>

        <div>
          <Label htmlFor="reg-email">Email</Label>
          <Input id="reg-email" type="email" placeholder="you@example.com" {...form.register('email')} />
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
          Sign Up (UI Preview)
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
  const form = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
  })

  if (sent) {
    return (
      <Card className="p-6 sm:p-7 border-border-strong text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-soft text-lime">
          <MailCheck className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold">Check your inbox (UI Preview)</h1>
        <p className="text-xs text-secondary leading-relaxed">
          No email was actually sent in Phase 2. In Phase 3, Mailpit (local dev) and verified SMTP (prod) will deliver your single-use reset link.
        </p>
        <div className="flex flex-col gap-2">
          <Button variant="lime" asChild>
            <Link to="/reset-password">Preview Reset Password Screen</Link>
          </Button>
          <Button variant="ghost" asChild>
            <Link to="/login">Back to Login</Link>
          </Button>
        </div>
      </Card>
    )
  }

  return (
    <Card className="p-6 sm:p-7 border-border-strong">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Forgot password</h1>
        <p className="mt-1 text-xs text-secondary">
          Enter your email to preview the reset link flow.
        </p>
      </div>
      <form onSubmit={form.handleSubmit(() => setSent(true))} className="space-y-4" noValidate>
        <div>
          <Label htmlFor="forgot-email">Email</Label>
          <Input id="forgot-email" type="email" placeholder="you@example.com" {...form.register('email')} />
          {form.formState.errors.email && (
            <p className="mt-1 text-xs text-danger">{form.formState.errors.email.message}</p>
          )}
        </div>
        <Button type="submit" variant="lime" size="lg" className="w-full">
          Send Reset Link (Demo)
        </Button>
      </form>
      <p className="mt-5 text-center text-xs">
        <Link to="/login" className="text-secondary hover:text-primary">← Back to Login</Link>
      </p>
    </Card>
  )
}

export function ResetPasswordPage() {
  const [done, setDone] = useState(false)
  const form = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
  })

  if (done) {
    return (
      <Card className="p-6 sm:p-7 border-border-strong text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-accent/15 text-emerald-accent">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold">Password reset preview complete</h1>
        <p className="text-xs text-secondary">
          Actual password hashing (Argon2id) and session revocation will run on the Spring Boot backend in Phase 3.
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
      <form onSubmit={form.handleSubmit(() => setDone(true))} className="space-y-4" noValidate>
        <div>
          <Label htmlFor="reset-pwd">New Password</Label>
          <PasswordInput
            id="reset-pwd"
            placeholder="Min. 10 characters"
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
        <Button type="submit" variant="lime" size="lg" className="w-full">
          Update Password (Demo)
        </Button>
      </form>
    </Card>
  )
}

export function VerifyEmailPage() {
  const pushToast = useFitUsStore((s) => s.pushToast)
  return (
    <Card className="p-6 sm:p-7 border-border-strong text-center space-y-4">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-soft text-purple-bright ring-1 ring-purple/30">
        <MailCheck className="h-7 w-7" />
      </div>
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight">Verify your email</h1>
        <p className="text-xs text-secondary leading-relaxed">
          In production, FitUs requires email verification before accessing your account.
          Local development uses Mailpit to preview verification emails.
        </p>
      </div>
      <div className="flex flex-col gap-2 pt-2">
        <Button variant="lime" asChild>
          <Link to="/onboarding">Continue to Onboarding Preview</Link>
        </Button>
        <Button
          variant="surface"
          onClick={() =>
            pushToast({
              title: 'Resend Email (UI Demo)',
              description: 'No email sent in Phase 2.',
              variant: 'default',
            })
          }
        >
          Resend Verification Email
        </Button>
      </div>
    </Card>
  )
}
