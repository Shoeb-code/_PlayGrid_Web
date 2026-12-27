import Link from 'next/link';
import React from 'react';

export default function ContactPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-6">
      <div className="space-y-2">
        <span className="inline-block text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#A75A32]">
          PlayGrid Support
        </span>
        <h1 className="text-3xl font-black text-[#F5F2EF] tracking-tight">Contact Us</h1>
      </div>
      <div className="rounded-2xl bg-[#141210] border border-[#29221D] p-6 space-y-4 text-sm text-[#A49B93] leading-relaxed">
        <p>
          Questions about browser game compatibility, multiplayer lobbies, or submitting HTML5 / Babylon.js / Phaser titles to PlayGrid?
        </p>
        <p className="text-[#F5F2EF] font-semibold">
          Platform Support: <span className="text-[#A75A32]">support@playgrid.gg</span>
        </p>
        <div className="pt-2">
          <Link href="/games" className="text-xs font-extrabold text-[#A75A32] hover:underline">
            Browse Games →
          </Link>
        </div>
      </div>
    </div>
  );
}
