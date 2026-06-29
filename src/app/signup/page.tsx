'use client'

import { useState } from 'react'
import { signupAction } from '@/actions/auth'
import Link from 'next/link'

export default function SignupPage() {
  const [error, setError] = useState<string | null>(null)
  const [isPending, setIsPending] = useState(false)

  async function handleSubmit(formData: FormData) {
    setIsPending(true)
    setError(null)
    const result = await signupAction(formData)
    if (result?.error) {
      setError(result.error)
      setIsPending(false)
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
      <div className="w-full max-w-md p-8">
        {/* Header */}
        <div className="mb-12">
          <h1 className="text-4xl font-black tracking-tighter uppercase">M&C</h1>
          <p className="text-neutral-600 font-mono text-sm mt-2 uppercase tracking-widest">Owner Onboarding</p>
        </div>

        {/* Form */}
        <form action={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-xs font-mono text-neutral-500 uppercase tracking-wider mb-2">Full Name</label>
            <input
              name="full_name"
              type="text"
              required
              autoComplete="name"
              className="w-full bg-[#050505] border border-neutral-800 px-4 py-4 font-mono text-lg text-white placeholder:text-neutral-700 focus:outline-none focus:border-white transition-none"
              placeholder="—"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-neutral-500 uppercase tracking-wider mb-2">Email</label>
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              className="w-full bg-[#050505] border border-neutral-800 px-4 py-4 font-mono text-lg text-white placeholder:text-neutral-700 focus:outline-none focus:border-white transition-none"
              placeholder="—"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-neutral-500 uppercase tracking-wider mb-2">Password</label>
            <input
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className="w-full bg-[#050505] border border-neutral-800 px-4 py-4 font-mono text-lg text-white placeholder:text-neutral-700 focus:outline-none focus:border-white transition-none"
              placeholder="Min 8 characters"
            />
          </div>

          {error && (
            <div className="text-system-red text-sm font-mono p-3 border border-system-red bg-system-red/10 uppercase tracking-wide">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-6 bg-white text-black font-black text-xl tracking-widest uppercase hover:bg-neutral-200 active:bg-neutral-400 disabled:bg-neutral-800 disabled:text-neutral-600 disabled:cursor-not-allowed transition-none"
          >
            {isPending ? 'CREATING...' : 'CREATE OWNER'}
          </button>
        </form>

        <div className="mt-8 text-center">
          <Link href="/login" className="text-neutral-600 font-mono text-xs uppercase hover:text-white tracking-wider">
            Already registered? → Login
          </Link>
        </div>
      </div>
    </div>
  )
}
