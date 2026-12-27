'use client';

import { Badge, Button, SurfaceCard } from '@playgrid/ui';
import { useQuery } from '@tanstack/react-query';
import { Award, Clock, Gamepad2, Heart, Swords, Trophy, User } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect } from 'react';
import { GameCard } from '@/components/GameCard';
import { apiFetch, type ProfilePayload } from '@/lib/api-client';
import { useAuthStore } from '@/store/useAuthStore';

function formatDuration(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, token, initialized } = useAuthStore();

  useEffect(() => {
    if (initialized && !user) {
      router.replace('/login?redirect=/profile');
    }
  }, [initialized, user, router]);

  const profileQuery = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: () => apiFetch<ProfilePayload>('/api/profile', { token }),
    enabled: Boolean(user && token),
  });

  if (!user) {
    return <div className="max-w-7xl mx-auto px-6 py-16 text-center text-[#A49B93]">Checking session...</div>;
  }

  const data = profileQuery.data;
  const profileUser = data?.user ?? user;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      {/* Header Banner */}
      <SurfaceCard className="p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 rounded-2xl bg-[#321509]/80 border border-[#6E3218] flex items-center justify-center">
            <User className="w-8 h-8 text-[#A75A32]" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-extrabold text-[#F5F2EF]">{profileUser.displayName}</h1>
              <Badge variant={profileUser.role === 'admin' ? 'accent' : 'default'} className="uppercase">
                {profileUser.role}
              </Badge>
            </div>
            <p className="text-sm text-[#A49B93]">@{profileUser.username} · {profileUser.email}</p>
          </div>
        </div>
        <div className="flex gap-2.5">
          <Link href="/games">
            <Button>Play Games</Button>
          </Link>
          {profileUser.role === 'admin' && (
            <Link href="/admin">
              <Button variant="secondary">Admin Console</Button>
            </Link>
          )}
        </div>
      </SurfaceCard>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SurfaceCard className="p-5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-[#A49B93]">
            <Gamepad2 className="w-4 h-4 text-[#A75A32]" />
            Games Played
          </div>
          <div className="text-2xl font-extrabold text-[#F5F2EF]">{profileUser.stats.gamesPlayed}</div>
        </SurfaceCard>
        <SurfaceCard className="p-5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-[#A49B93]">
            <Clock className="w-4 h-4 text-[#A75A32]" />
            Total Playtime
          </div>
          <div className="text-2xl font-extrabold text-[#F5F2EF]">
            {formatDuration(profileUser.stats.totalPlaytimeSeconds)}
          </div>
        </SurfaceCard>
        <SurfaceCard className="p-5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-[#A49B93]">
            <Swords className="w-4 h-4 text-[#A75A32]" />
            Multiplayer Record
          </div>
          <div className="text-2xl font-extrabold text-[#F5F2EF]">
            {profileUser.stats.multiplayerWins}W / {profileUser.stats.multiplayerMatches}M
          </div>
        </SurfaceCard>
        <SurfaceCard className="p-5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-[#A49B93]">
            <Trophy className="w-4 h-4 text-[#A75A32]" />
            Best Score
          </div>
          <div className="text-2xl font-extrabold text-[#F5F2EF] font-mono">
            {profileUser.stats.bestScore.toLocaleString()}
          </div>
        </SurfaceCard>
      </div>

      {/* Achievements & Best Scores */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SurfaceCard className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[#A75A32]" />
            <h2 className="text-lg font-bold text-[#F5F2EF]">Achievements</h2>
          </div>
          <div className="space-y-3">
            {(data?.achievements ?? []).map((ach) => (
              <div
                key={ach.id}
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                  ach.unlockedAt
                    ? 'bg-[#321509]/50 border-[#6E3218]'
                    : 'bg-[#100F0D] border-[#29221D] opacity-70'
                }`}
              >
                <div>
                  <div className="text-sm font-bold text-[#F5F2EF]">{ach.title}</div>
                  <div className="text-xs text-[#A49B93]">{ach.description}</div>
                </div>
                <Badge variant={ach.unlockedAt ? 'accent' : 'default'}>
                  {ach.unlockedAt ? `+${ach.points} pts` : 'Locked'}
                </Badge>
              </div>
            ))}
          </div>
        </SurfaceCard>

        <SurfaceCard className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#A75A32]" />
            <h2 className="text-lg font-bold text-[#F5F2EF]">Personal Best Scores</h2>
          </div>
          <div className="space-y-2.5">
            {(data?.bestScores ?? []).map((s) => (
              <Link
                key={s.gameId}
                href={`/games/${s.gameSlug}`}
                className="flex items-center justify-between p-3.5 rounded-xl bg-[#100F0D] border border-[#29221D] hover:border-[#6E3218]"
              >
                <span className="text-sm font-semibold text-[#F5F2EF]">{s.gameTitle}</span>
                <span className="font-mono font-bold text-[#A75A32]">{s.score.toLocaleString()}</span>
              </Link>
            ))}
            {(!data || data.bestScores.length === 0) && (
              <p className="text-sm text-[#A49B93]">Play a game while signed in to record your best scores.</p>
            )}
          </div>
        </SurfaceCard>
      </div>

      {/* Favorite Games */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Heart className="w-5 h-5 text-[#A75A32]" />
          <h2 className="text-xl font-extrabold text-[#F5F2EF]">Favorite Games</h2>
        </div>
        {(data?.favorites ?? []).length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {data!.favorites.map((g) => (
              <GameCard key={g.id} game={g} />
            ))}
          </div>
        ) : (
          <SurfaceCard className="p-6 text-sm text-[#A49B93]">
            No favorites saved yet. Click the heart icon on any game page to save it here.
          </SurfaceCard>
        )}
      </section>

      {/* Recent Sessions */}
      <SurfaceCard className="p-6 space-y-4">
        <h2 className="text-lg font-bold text-[#F5F2EF]">Recent Gaming History</h2>
        <div className="space-y-2.5">
          {(data?.recentSessions ?? []).map((sess) => (
            <div
              key={sess.id}
              className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#100F0D] border border-[#29221D] text-sm"
            >
              <Link href={`/play/${sess.gameSlug}`} className="font-semibold text-[#F5F2EF] hover:text-[#A75A32]">
                {sess.gameTitle}
              </Link>
              <div className="flex items-center gap-4 text-xs text-[#A49B93]">
                <span>Duration: {sess.durationSeconds}s</span>
                {typeof sess.score === 'number' && (
                  <span className="font-mono font-bold text-[#A75A32]">Score: {sess.score.toLocaleString()}</span>
                )}
                <span>{new Date(sess.startedAt).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
          {(!data || data.recentSessions.length === 0) && (
            <p className="text-sm text-[#A49B93]">No recent sessions recorded yet.</p>
          )}
        </div>
      </SurfaceCard>
    </div>
  );
}
