'use client';

import {
  TOWER_LEVEL_METADATA,
  createMiniLevelTowersRenderer,
  mountTowerGameplayPreview,
  mountTowerHeroViewer,
} from '@playgrid/game-tower-master';
import { CheckCircle2, Lock, Play } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

export function TowerHeroViewer({ reducedMotion }: { reducedMotion: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    return mountTowerHeroViewer(canvas, {
      reducedMotion,
      onDragStateChange: setDragging,
    });
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Interactive 3D Tower Master architectural tower — drag to orbit"
      className={`w-full h-full block touch-pan-y select-none ${
        dragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    />
  );
}

export function TowerGameplayPreview({ reducedMotion }: { reducedMotion: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    return mountTowerGameplayPreview(canvas, reducedMotion);
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Live 3D gameplay preview of moving beveled blocks stacking atop the platform"
      className="w-full h-full block"
    />
  );
}

export function TowerLevelSelector3D({
  selectedLevel,
  highestUnlockedLevel,
  onSelectLevel,
  onPlayLevel,
}: {
  selectedLevel: number;
  highestUnlockedLevel: number;
  onSelectLevel: (level: number) => void;
  onPlayLevel: (level: number) => void;
}) {
  const canvasMapRef = useRef<Record<number, HTMLCanvasElement | null>>({});
  const [hoveredLevel, setHoveredLevel] = useState<number | null>(null);
  const stateRef = useRef({ selectedLevel, hoveredLevel, highestUnlockedLevel });
  stateRef.current = { selectedLevel, hoveredLevel, highestUnlockedLevel };

  useEffect(() => {
    const renderer = createMiniLevelTowersRenderer();
    let raf = 0;
    const start = performance.now();

    const frame = (now: number) => {
      const elapsed = (now - start) / 1000;
      const cur = stateRef.current;
      const cards = TOWER_LEVEL_METADATA.map((meta) => {
        const canvas = canvasMapRef.current[meta.level];
        if (!canvas) return null;
        return {
          level: meta.level,
          canvas,
          hovered: cur.hoveredLevel === meta.level,
          selected: cur.selectedLevel === meta.level,
          locked: meta.level > cur.highestUnlockedLevel,
        };
      }).filter((x): x is NonNullable<typeof x> => x !== null);

      if (cards.length > 0) {
        renderer.renderCards(cards, elapsed);
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      renderer.dispose();
    };
  }, []);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {TOWER_LEVEL_METADATA.map((meta) => {
        const isLocked = meta.level > highestUnlockedLevel;
        const isCompleted = meta.level < highestUnlockedLevel;
        const isSelected = meta.level === selectedLevel;
        const isHovered = meta.level === hoveredLevel;

        return (
          <div
            key={meta.level}
            data-tm-level-card={meta.level}
            role="button"
            tabIndex={0}
            aria-label={`${meta.code} ${meta.name}`}
            aria-pressed={isSelected}
            onMouseEnter={() => setHoveredLevel(meta.level)}
            onMouseLeave={() => setHoveredLevel((h) => (h === meta.level ? null : h))}
            onClick={() => {
              if (!isLocked) onSelectLevel(meta.level);
            }}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !isLocked) {
                e.preventDefault();
                onSelectLevel(meta.level);
              }
            }}
            className={`group relative rounded-2xl border p-4 transition-all duration-200 flex flex-col justify-between ${
              isLocked
                ? 'border-[#29221D]/70 bg-[#11100F]/70 opacity-60 cursor-not-allowed'
                : isSelected
                  ? 'border-[#A75A32] bg-[#171411] shadow-[0_16px_38px_-14px_rgba(167,90,50,0.65)] scale-[1.02] cursor-pointer'
                  : isHovered
                    ? 'border-[#A75A32]/70 bg-[#171411] shadow-[0_12px_28px_-14px_rgba(110,50,24,0.45)] cursor-pointer'
                    : 'border-[#29221D] bg-[#11100F] hover:border-[#6E3218] cursor-pointer'
            }`}
          >
            {/* Header row */}
            <div className="flex items-center justify-between text-[10px] font-mono font-bold tracking-wider uppercase">
              <span className={isSelected ? 'text-[#D99A6A]' : 'text-[#A49B94]'}>{meta.code}</span>
              {isLocked ? (
                <span className="inline-flex items-center gap-1 text-[#A49B94]">
                  <Lock className="w-3 h-3" />
                </span>
              ) : isCompleted ? (
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </span>
              ) : (
                <span className="text-[#A75A32]">{meta.difficulty}</span>
              )}
            </div>

            {/* Real 3D Miniature Tower Viewport */}
            <div className="relative my-3 aspect-[16/11] w-full rounded-xl bg-[#08090B]/70 border border-[#29221D]/70 overflow-hidden flex items-center justify-center">
              <canvas
                ref={(el) => {
                  canvasMapRef.current[meta.level] = el;
                }}
                width={320}
                height={220}
                className="w-full h-full block"
              />
            </div>

            {/* Footer */}
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-black tracking-tight text-[#F5F2EF]">{meta.name}</span>
                <span className="text-[10px] font-mono text-[#A49B94]">{meta.difficulty}</span>
              </div>

              {isSelected && !isLocked ? (
                <button
                  type="button"
                  data-tm-play-level={meta.level}
                  onClick={(e) => {
                    e.stopPropagation();
                    onPlayLevel(meta.level);
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-[#A75A32] to-[#6E3218] hover:from-[#C4774A] hover:to-[#8B4525] border border-[#D99A6A]/45 py-2 text-[11px] font-black uppercase tracking-wider text-[#F5F2EF] shadow-lg cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-[#F5F2EF]" /> Play Level
                </button>
              ) : (
                <div className="h-[32px] flex items-center text-[11px] font-semibold text-[#A49B94]">
                  {isLocked ? 'Unlock by climbing higher' : 'Click to select'}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
