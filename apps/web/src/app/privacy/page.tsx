import Link from 'next/link';
import React from 'react';

export default function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-6">
      <div className="space-y-2">
        <span className="inline-block text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#A75A32]">
          PlayGrid Legal
        </span>
        <h1 className="text-3xl font-black text-[#F5F2EF] tracking-tight">Privacy Policy</h1>
      </div>
      <div className="rounded-2xl bg-[#141210] border border-[#29221D] p-6 space-y-4 text-sm text-[#A49B93] leading-relaxed">
        <p>
          PlayGrid stores only essential account profile details (email, username, display name),
          game session telemetry, favorites, and leaderboard high scores needed to run instant browser gameplay.
        </p>
        <p>
          Guest players can play singleplayer HTML5 and WebGL games locally with local progress storage without creating an account.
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
