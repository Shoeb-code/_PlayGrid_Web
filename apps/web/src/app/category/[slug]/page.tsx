import Link from 'next/link';
import { notFound } from 'next/navigation';
import React from 'react';
import { GameCard } from '@/components/GameCard';
import { fetchCategoriesSafe, fetchGamesSafe } from '@/lib/api-client';

export const dynamic = 'force-dynamic';

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [categories, gamesRes] = await Promise.all([
    fetchCategoriesSafe(),
    fetchGamesSafe(`category=${encodeURIComponent(slug)}&limit=40`),
  ]);

  const category = categories.find((c) => c.slug === slug);
  if (!category) {
    notFound();
  }

  const filteredGames = gamesRes.items.filter((g) => g.categories.includes(slug));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {categories.map((c) => (
          <Link
            key={c.id}
            href={`/category/${c.slug}`}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border shrink-0 transition-colors ${
              c.slug === slug
                ? 'bg-[#6E3218] text-[#F5F2EF] border-[#A75A32]/60 shadow-[0_2px_0_#321509]'
                : 'bg-[#141210] text-[#A49B93] border-[#29221D] hover:text-[#F5F2EF] hover:border-[#6E3218]'
            }`}
          >
            {c.name}
          </Link>
        ))}
      </div>

      <div className="rounded-3xl bg-[#141210] border border-[#29221D] p-7 space-y-2">
        <span className="text-xs font-extrabold uppercase tracking-widest text-[#A75A32]">
          Category Collection
        </span>
        <h1 className="text-3xl font-black text-[#F5F2EF]">{category.name}</h1>
        <p className="text-sm text-[#A49B93] max-w-2xl">{category.description}</p>
      </div>

      {filteredGames.length === 0 ? (
        <div className="rounded-3xl bg-[#141210] border border-[#29221D] p-12 text-center text-[#A49B93]">
          No published games in this category yet. Check back soon or explore{' '}
          <Link href="/games" className="text-[#A75A32] font-semibold underline">
            all games
          </Link>
          .
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredGames.map((g) => (
            <GameCard key={g.id} game={g} />
          ))}
        </div>
      )}
    </div>
  );
}
