'use client';

import {
  createWaterSortMiniLevelsRenderer,
  generateLevel,
  loadWaterSortProgress,
  mountWaterSortHeroViewer,
  type MiniLevelsRendererHandle,
} from '@playgrid/game-water-sort';
import { Move, Play, Sparkles } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface LevelTierPreset {
  id: 'easy' | 'medium' | 'hard' | 'expert';
  label: string;
  level: number;
  range: string;
  spec: string;
}

export const WATER_SORT_TIER_PRESETS: LevelTierPreset[] = [
  { id: 'easy', label: 'Easy', level: 1, range: 'Lv. 1–20', spec: '3–4 Colours · 2 Empty' },
  { id: 'medium', label: 'Medium', level: 21, range: 'Lv. 21–50', spec: '5–7 Colours · 2 Empty' },
  { id: 'hard', label: 'Hard', level: 51, range: 'Lv. 51–85', spec: '8–10 Colours · 2 Empty' },
  { id: 'expert', label: 'Expert', level: 86, range: 'Lv. 86–120', spec: '10–12 Colours · 2 Empty' },
];

export function WaterSortHeroViewer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [interacted, setInteracted] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handle = mountWaterSortHeroViewer(canvas, {
      onReady: () => setReady(true),
    });
    return () => {
      handle.dispose();
    };
  }, []);

  return (
    <div
      className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden border border-[#2D231B] bg-[#08090B] shadow-[0_30px_70px_-24px_rgba(110,50,24,0.45)] select-none"
      onPointerDown={() => setInteracted(true)}
    >
      <canvas
        ref={canvasRef}
        aria-label="Interactive 3D Water Sort glass bottles pouring"
        className="w-full h-full block cursor-grab active:cursor-grabbing outline-none"
      />
      {!ready && (
        <div className="absolute inset-0 bg-[#08090B] flex items-center justify-center">
          <div className="h-7 w-7 rounded-full border-2 border-[#A75A32] border-t-transparent animate-spin" />
        </div>
      )}
      <div
        className={`pointer-events-none absolute bottom-3.5 left-3.5 inline-flex items-center gap-1.5 rounded-full border border-[#2D231B] bg-[#11100F]/85 backdrop-blur-md px-3 py-1.5 text-[11px] font-semibold text-[#A49B93] transition-opacity duration-300 ${
          interacted ? 'opacity-35' : 'opacity-90'
        }`}
      >
        <Move className="w-3.5 h-3.5 text-[#C4774A]" />
        Drag to inspect 3D vessels
      </div>
    </div>
  );
}

export function WaterSortLevelSelector3D({
  selectedLevel,
  onSelectLevel,
  onPlayLevel,
}: {
  selectedLevel: number;
  onSelectLevel: (level: number) => void;
  onPlayLevel: (level: number) => void;
}) {
  const rendererRef = useRef<MiniLevelsRendererHandle | null>(null);
  const canvasRefs = useRef<Record<string, HTMLCanvasElement | null>>({});
  const hoverAmounts = useRef<Record<string, number>>({});
  const hoveredIdRef = useRef<string | null>(null);
  const selectedLevelRef = useRef(selectedLevel);
  selectedLevelRef.current = selectedLevel;
  const [unlockedLevel, setUnlockedLevel] = useState(1);

  const levelDataMap = useMemo(() => {
    const map = new Map<number, ReturnType<typeof generateLevel>>();
    for (const preset of WATER_SORT_TIER_PRESETS) {
      map.set(preset.level, generateLevel(preset.level));
    }
    return map;
  }, []);

  useEffect(() => {
    const prog = loadWaterSortProgress();
    setUnlockedLevel(prog.unlockedLevel);
  }, []);

  const paintAllCards = React.useCallback(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    for (const preset of WATER_SORT_TIER_PRESETS) {
      const cvs = canvasRefs.current[preset.id];
      const cfg = levelDataMap.get(preset.level);
      if (!cvs || !cfg) continue;
      renderer.renderLevelToCanvas(cvs, cfg.initialTubes, {
        hover: hoverAmounts.current[preset.id] ?? 0,
        selected: selectedLevelRef.current === preset.level,
        yawOffset: preset.level === 1 ? -0.06 : preset.level === 21 ? 0.04 : -0.04,
      });
    }
  }, [levelDataMap]);

  useEffect(() => {
    const renderer = createWaterSortMiniLevelsRenderer();
    rendererRef.current = renderer;

    paintAllCards();
    renderer.onReady(() => {
      if (running) paintAllCards();
    });
    const t1 = window.setTimeout(() => {
      if (running) paintAllCards();
    }, 150);
    const t2 = window.setTimeout(() => {
      if (running) paintAllCards();
    }, 500);

    let rafId = 0;
    let running = true;
    const tick = () => {
      if (!running) return;
      let dirty = false;
      for (const preset of WATER_SORT_TIER_PRESETS) {
        const target = hoveredIdRef.current === preset.id ? 1 : 0;
        const curr = hoverAmounts.current[preset.id] ?? 0;
        const next = curr + (target - curr) * 0.16;
        if (Math.abs(next - curr) > 0.008) {
          hoverAmounts.current[preset.id] = next;
          const cvs = canvasRefs.current[preset.id];
          const cfg = levelDataMap.get(preset.level);
          if (cvs && cfg) {
            renderer.renderLevelToCanvas(cvs, cfg.initialTubes, {
              hover: next,
              selected: selectedLevelRef.current === preset.level,
              yawOffset: preset.level === 1 ? -0.06 : preset.level === 21 ? 0.04 : -0.04,
            });
          }
          dirty = true;
        }
      }
      if (dirty) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const startLoopIfIdle = () => {
      if (!rafId && running) {
        rafId = requestAnimationFrame(tick);
      }
    };

    (renderer as unknown as { __kick?: () => void }).__kick = startLoopIfIdle;

    return () => {
      running = false;
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      if (rafId) cancelAnimationFrame(rafId);
      renderer.dispose();
      rendererRef.current = null;
    };
  }, [levelDataMap, paintAllCards]);

  useEffect(() => {
    paintAllCards();
  }, [selectedLevel, paintAllCards]);

  const handleHoverChange = (id: string | null) => {
    hoveredIdRef.current = id;
    const kick = (rendererRef.current as unknown as { __kick?: () => void } | null)?.__kick;
    kick?.();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C4774A]">
            Interactive 3D Stages
          </p>
          <h2 className="mt-1 text-2xl sm:text-3xl font-black tracking-tight text-[#F5F2EF]">
            Select Lab Difficulty
          </h2>
        </div>

        <button
          type="button"
          onClick={() => onPlayLevel(unlockedLevel)}
          className="inline-flex items-center gap-2 rounded-xl border border-[#C4774A]/40 bg-[#171411] hover:bg-[#221A15] px-4 py-2 text-xs font-bold text-[#F3D0B1] transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#C4774A]" />
          Continue Progress (Lv. {unlockedLevel})
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {WATER_SORT_TIER_PRESETS.map((preset) => {
          const isSelected = selectedLevel === preset.level;
          const cfg = levelDataMap.get(preset.level);
          return (
            <div
              key={preset.id}
              onMouseEnter={() => handleHoverChange(preset.id)}
              onMouseLeave={() => handleHoverChange(null)}
              onClick={() => onSelectLevel(preset.level)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectLevel(preset.level);
                }
              }}
              className={`group relative rounded-2xl overflow-hidden border text-left transition-all duration-200 cursor-pointer ${
                isSelected
                  ? 'border-[#C4774A] bg-[#171411] shadow-[0_18px_40px_-14px_rgba(167,90,50,0.45)] -translate-y-0.5'
                  : 'border-[#29221D] bg-[#11100F] hover:border-[#8B4729] hover:-translate-y-1'
              }`}
            >
              <div className="relative aspect-[16/10] bg-[#0B0A09] overflow-hidden border-b border-[#29221D]">
                <canvas
                  ref={(el) => {
                    canvasRefs.current[preset.id] = el;
                  }}
                  width={460}
                  height={290}
                  className="w-full h-full block"
                />
                <span className="absolute top-2.5 left-2.5 rounded-full bg-[#08090B]/85 border border-[#2D231B] px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase text-[#D99A6A]">
                  {preset.range}
                </span>
              </div>

              <div className="p-4 flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-black text-[#F5F2EF]">{preset.label}</div>
                  <div className="text-[11px] font-medium text-[#A49B93] mt-0.5">
                    {cfg ? `${cfg.initialTubes.length} Bottles · ${cfg.numColors} Colours` : preset.spec}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectLevel(preset.level);
                    onPlayLevel(preset.level);
                  }}
                  aria-label={`Play ${preset.label} Level ${preset.level}`}
                  className={`inline-flex items-center justify-center h-9 w-9 rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-[#A75A32] border-[#D99A6A]/50 text-[#FFF7F0]'
                      : 'bg-[#171411] border-[#2D231B] text-[#D99A6A] group-hover:bg-[#6E3218] group-hover:text-white'
                  }`}
                >
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
