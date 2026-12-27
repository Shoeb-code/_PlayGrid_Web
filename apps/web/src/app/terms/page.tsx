import Link from 'next/link';
import React from 'react';

export default function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-6">
      <div className="space-y-2">
        <span className="inline-block text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#A75A32]">
          PlayGrid Legal
        </span>
        <h1 className="text-3xl font-black text-[#F5F2EF] tracking-tight">Terms of Service</h1>
      </div>
      <div className="rounded-2xl bg-[#141210] border border-[#29221D] p-6 space-y-4 text-sm text-[#A49B93] leading-relaxed">
        <p>
          All browser games, multiplayer rooms, and leaderboard competitions on PlayGrid must be played fairly without automated score manipulation or abusive conduct.
        </p>
        <p>
          Verified score submissions are validated server-side against active play sessions before appearing on global rankings.
        </p>
        <div className="pt-2">
          <Link href="/games" className="text-xs font-extrabold text-[#A75A32] hover:underline">
            Return to All Games →
          </Link>
        </div>
      </div>
    </div>
  );
}
