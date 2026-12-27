'use client';

import { Button, Input, SurfaceCard } from '@playgrid/ui';
import Link from 'next/link';
import React, { useState } from 'react';
import { apiFetch } from '@/lib/api-client';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <SurfaceCard className="p-8 space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-extrabold text-[#F5F2EF]">Reset password</h1>
          <p className="text-sm text-[#A49B93]">Enter your email address to receive a password reset link.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          {message && (
            <div className="p-3 rounded-xl bg-[#321509]/70 border border-[#6E3218] text-xs text-[#F5F2EF]">
              {message}
            </div>
          )}
          {error && (
            <div className="p-3 rounded-xl bg-[#1F1410] border border-[#51230F] text-xs text-[#E6D5C9]">
              {error}
            </div>
          )}
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Sending...' : 'Send Reset Link'}
          </Button>
        </form>

        <div className="text-center text-xs text-[#A49B93]">
          <Link href="/login" className="text-[#A75A32] hover:text-[#F5F2EF] font-semibold">
            ← Back to sign in
          </Link>
        </div>
      </SurfaceCard>
    </div>
  );
}
