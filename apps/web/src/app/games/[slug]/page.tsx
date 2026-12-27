import { notFound } from 'next/navigation';
import React from 'react';
import { GameDetailsClient } from '@/components/GameDetailsClient';
import { fetchGameBySlugSafe, fetchPublishedApexCircuitSafe } from '@/lib/api-client';

export const dynamic = 'force-dynamic';

export default async function GameDetailsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await fetchGameBySlugSafe(slug);
  if (!data) {
    notFound();
  }

  const apexCircuitConfig =
    slug === 'apex-circuit-3d' ? await fetchPublishedApexCircuitSafe() : null;

  return (
    <GameDetailsClient
      game={data.game}
      similar={data.similar}
      apexCircuitConfig={apexCircuitConfig}
    />
  );
}
