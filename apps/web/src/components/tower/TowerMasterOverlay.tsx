'use client';

import {
  BLOCKS_PER_LEVEL,
  TOWER_LEVEL_METADATA,
  type TowerPlacementResult,
  type TowerSnapshot,
} from '@playgrid/game-tower-master';
import type { GraphicsQuality } from '@playgrid/shared-types';
import {
  Award,
  Flame,
  Layers,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

export interface TowerOverlayProps {
  snapshot: TowerSnapshot;
  lastPlacement: TowerPlacementResult | null;
  muted: boolean;
  volume: number;
  quality: GraphicsQuality;
  onStartPlay: (level?: number) => void;
  onSelectPreviewLevel?: (level: number) => void;
  onDrop: () => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnToMenu: () => void;
  onExitToLobby: () => void;
  onToggleMute: () => void;
  onChangeVolume: (vol: number) => void;
  onChangeQuality: (q: GraphicsQuality) => void;
}

export function TowerMasterOverlay({
  snapshot,
  lastPlacement,
  muted,
  volume,
  quality,
  onStartPlay,
  onSelectPreviewLevel,
  onDrop,
  onPause,
  onResume,
  onRestart,
  onReturnToMenu,
  onExitToLobby,
  onToggleMute,
  onChangeVolume,
  onChangeQuality,
}: TowerOverlayProps) {
  const [showSettings, setShowSettings] = useState(false);
  const [showGameOverCard, setShowGameOverCard] = useState(false);
  const [feedbackKey, setFeedbackKey] = useState(0);
  const [visibleFeedback, setVisibleFeedback] = useState<TowerPlacementResult | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!lastPlacement || lastPlacement.grade === 'miss') return;
    setVisibleFeedback(lastPlacement);
    setFeedbackKey((k) => k + 1);
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => {
      setVisibleFeedback(null);
    }, 950);
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, [lastPlacement]);

  useEffect(() => {
    if (snapshot.status !== 'gameover') {
      setShowGameOverCard(false);
      return;
    }
    const timer = setTimeout(() => setShowGameOverCard(true), 420);
    return () => clearTimeout(timer);
  }, [snapshot.status]);

  useEffect(() => {
    if (snapshot.status !== 'paused' && snapshot.status !== 'start') {
      setShowSettings(false);
    }
  }, [snapshot.status]);

  const stopBubble = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const levelProgressPct = Math.min(
    100,
    Math.round((((snapshot.floor % BLOCKS_PER_LEVEL) || (snapshot.floor > 0 ? BLOCKS_PER_LEVEL : 0)) / BLOCKS_PER_LEVEL) * 100)
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-20 select-none overflow-hidden font-sans text-[#F5F2EF]">
      {/* ===================================================================
          ACTIVE GAMEPLAY HUD + FULL-STAGE DROP INTERACTION LAYER
         =================================================================== */}
      {snapshot.status === 'playing' && (
        <div
          role="button"
          tabIndex={-1}
          aria-label="Drop block"
          onPointerDown={(e) => {
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            e.preventDefault();
            onDrop();
          }}
          className="pointer-events-auto absolute inset-0 flex flex-col justify-between p-3 sm:p-5 touch-none cursor-pointer"
        >
          {/* Minimal Translucent Copper/Obsidian Top Telemetry */}
          <div className="flex items-start justify-between gap-2">
            {/* Left: Level, Height, Width & Stage Progress */}
            <div
              onPointerDown={stopBubble}
              className="flex flex-col gap-1.5 rounded-xl border border-[#29221D] bg-[#11100F]/85 px-3.5 py-2 backdrop-blur-md shadow-lg min-w-[162px]"
            >
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-[#421E12] border border-[#A75A32]/40 px-2 py-0.5 text-[10px] font-black tracking-wider text-[#D99A6A] uppercase">
                  <Layers className="w-3 h-3" /> LV {snapshot.level}
                </span>
                <span className="text-xs font-bold text-[#F5F2EF] hidden sm:inline">
                  {snapshot.levelName}
                </span>
                {snapshot.isBonusFloor && (
                  <span className="rounded-md bg-[#A75A32] px-1.5 py-0.5 text-[9px] font-black text-[#F5F2EF]">
                    2X
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#A49B94]">
                <span>Height {snapshot.floor}F</span>
                <span>Size {snapshot.blockWidthPct}%</span>
              </div>
              <div className="h-1 w-full rounded-full bg-[#08090B] overflow-hidden">
                <div
                  className="h-full bg-[#A75A32] transition-all duration-200"
                  style={{ width: `${levelProgressPct}%` }}
                />
              </div>
            </div>

            {/* Center: Score, Combo & Placement Feedback */}
            <div className="flex flex-col items-center gap-1.5">
              <div className="rounded-xl border border-[#29221D] bg-[#11100F]/85 px-5 py-1.5 backdrop-blur-md shadow-xl text-center">
                <div className="text-[9px] font-extrabold uppercase tracking-[0.22em] text-[#A49B94]">
                  SCORE
                </div>
                <div className="text-2xl sm:text-4xl font-black tracking-tight text-[#F5F2EF] tabular-nums leading-none">
                  {snapshot.score.toLocaleString()}
                </div>
              </div>

              {snapshot.combo >= 2 && (
                <div className="inline-flex items-center gap-1 rounded-full border border-[#A75A32] bg-[#421E12]/90 px-3 py-0.5 text-xs font-black text-[#D99A6A] backdrop-blur-md">
                  <Flame className="w-3.5 h-3.5 fill-[#D99A6A]" />
                  PERFECT &times;{snapshot.combo}
                </div>
              )}

              {visibleFeedback && (
                <div
                  key={feedbackKey}
                  className={`rounded-full px-3.5 py-1 text-xs font-black tracking-wide shadow-lg backdrop-blur-md ${
                    visibleFeedback.grade === 'perfect'
                      ? 'bg-gradient-to-r from-[#A75A32] to-[#C4774A] text-[#F5F2EF] border border-[#D99A6A]'
                      : visibleFeedback.grade === 'good'
                        ? 'bg-emerald-600/90 text-white'
                        : visibleFeedback.grade === 'close'
                          ? 'bg-amber-600/90 text-white'
                          : 'bg-[#171411]/90 text-[#F5F2EF] border border-[#29221D]'
                  }`}
                >
                  {visibleFeedback.grade === 'perfect'
                    ? visibleFeedback.expandedWidth
                      ? `PERFECT! +${visibleFeedback.pointsAwarded} · EXPANDED`
                      : `PERFECT! +${visibleFeedback.pointsAwarded}`
                    : visibleFeedback.grade === 'good'
                      ? `GOOD +${visibleFeedback.pointsAwarded}`
                      : visibleFeedback.grade === 'close'
                        ? `CLOSE SAVE +${visibleFeedback.pointsAwarded}`
                        : `+${visibleFeedback.pointsAwarded}`}
                </div>
              )}
            </div>

            {/* Right: Best Score, Mute, Pause */}
            <div onPointerDown={stopBubble} className="flex items-center gap-1.5 sm:gap-2">
              <div className="hidden sm:flex items-center gap-1.5 rounded-xl border border-[#29221D] bg-[#11100F]/85 px-3 py-2 text-xs font-bold text-[#F5F2EF] backdrop-blur-md">
                <Trophy className="w-3.5 h-3.5 text-[#D99A6A]" />
                <span className="tabular-nums">{snapshot.bestScore.toLocaleString()}</span>
              </div>

              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#29221D] bg-[#11100F]/85 text-[#F5F2EF] hover:border-[#A75A32] backdrop-blur-md transition cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-[#D99A6A]" />}
              </button>

              <button
                type="button"
                onClick={onPause}
                aria-label="Pause game"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#29221D] bg-[#11100F]/85 px-3 text-xs font-extrabold text-[#F5F2EF] hover:border-[#A75A32] backdrop-blur-md transition cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5 text-[#D99A6A]" />
                <span className="hidden sm:inline">Pause</span>
              </button>
            </div>
          </div>

          {/* Non-intrusive Level-Up Banner */}
          {snapshot.levelUpBanner && (
            <div className="pointer-events-none self-center rounded-xl border border-[#A75A32] bg-[#11100F]/90 px-5 py-2.5 text-center backdrop-blur-md shadow-2xl">
              <div className="text-[10px] font-black uppercase tracking-[0.22em] text-[#D99A6A]">
                LEVEL COMPLETE · NEXT TIER
              </div>
              <div className="text-base sm:text-lg font-black text-[#F5F2EF]">
                Level {snapshot.levelUpBanner.level} &middot; {snapshot.levelUpBanner.name}
              </div>
            </div>
          )}

          {/* Subtle Bottom Input Hint */}
          <div className="self-center rounded-full border border-[#29221D] bg-[#08090B]/70 px-4 py-1 text-[11px] font-semibold tracking-wide text-[#A49B94] backdrop-blur-sm">
            Space, Click, or Tap to stack block
          </div>
        </div>
      )}

      {/* ===================================================================
          START SCREEN OVERLAY (Showcase 3D Tower Live Behind)
         =================================================================== */}
      {snapshot.status === 'start' && (
        <div className="pointer-events-auto absolute inset-0 flex flex-col justify-between bg-gradient-to-t from-[#08090B]/90 via-[#08090B]/15 to-[#08090B]/60 p-4 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-lg border border-[#29221D] bg-[#11100F]/85 px-3.5 py-1.5 text-xs font-extrabold text-[#D99A6A] backdrop-blur-md">
              <Trophy className="w-3.5 h-3.5 text-[#C4774A]" />
              BEST <span className="tabular-nums text-[#F5F2EF]">{snapshot.bestScore.toLocaleString()}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute sound' : 'Mute sound'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#29221D] bg-[#11100F]/85 text-[#F5F2EF] hover:border-[#A75A32] backdrop-blur-md transition cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-[#D99A6A]" />}
              </button>
              <button
                type="button"
                onClick={() => setShowSettings((s) => !s)}
                aria-label="Sound and graphics settings"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#29221D] bg-[#11100F]/85 px-3 text-xs font-bold text-[#F5F2EF] hover:border-[#A75A32] backdrop-blur-md transition cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 text-[#D99A6A]" />
                <span className="hidden sm:inline">Settings</span>
              </button>
            </div>
          </div>

          {showSettings ? (
            <div className="mx-auto w-full max-w-sm rounded-2xl border border-[#A75A32]/45 bg-[#171411]/95 p-5 backdrop-blur-xl shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black uppercase tracking-wider text-[#D99A6A]">Audio &amp; Graphics</h3>
                <button
                  type="button"
                  onClick={() => setShowSettings(false)}
                  className="text-xs font-bold text-[#A49B94] hover:text-[#F5F2EF] cursor-pointer"
                >
                  Done
                </button>
              </div>
              <SettingsControls
                muted={muted}
                volume={volume}
                quality={quality}
                onToggleMute={onToggleMute}
                onChangeVolume={onChangeVolume}
                onChangeQuality={onChangeQuality}
              />
            </div>
          ) : (
            <div />
          )}

          {/* Bottom Start Action + Compact Unlocked Level Selector Pills */}
          <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-3.5 text-center">
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-[#F5F2EF] drop-shadow-[0_6px_22px_rgba(0,0,0,0.85)]">
              TOWER <span className="text-[#C4774A]">MASTER</span> 3D
            </h1>

            <div className="flex flex-wrap justify-center gap-1.5">
              {TOWER_LEVEL_METADATA.map((meta) => {
                const unlocked = meta.level <= Math.max(1, snapshot.highestLevel);
                const active = snapshot.level === meta.level;
                return (
                  <button
                    key={meta.level}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onSelectPreviewLevel?.(meta.level)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      !unlocked
                        ? 'border-[#29221D]/60 bg-[#11100F]/60 text-[#A49B94]/50 cursor-not-allowed'
                        : active
                          ? 'border-[#A75A32] bg-[#421E12] text-[#F5F2EF]'
                          : 'border-[#29221D] bg-[#11100F]/85 text-[#A49B94] hover:border-[#A75A32]/60 hover:text-[#F5F2EF]'
                    }`}
                  >
                    {!unlocked && <Lock className="w-2.5 h-2.5" />}
                    LV 0{meta.level} {meta.name}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-tm-start
              onClick={() => onStartPlay(snapshot.level)}
              className="inline-flex items-center gap-3 rounded-xl bg-gradient-to-b from-[#A75A32] to-[#6E3218] hover:from-[#C4774A] hover:to-[#8B4525] border border-[#D99A6A]/50 px-10 py-3.5 text-sm font-black tracking-wider uppercase text-[#F5F2EF] shadow-[0_14px_34px_-8px_rgba(110,50,24,0.85)] active:translate-y-0.5 transition cursor-pointer"
            >
              <Play className="w-4 h-4 fill-[#F5F2EF]" />
              Play Level {snapshot.level}
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================
          PAUSE SCREEN OVERLAY
         =================================================================== */}
      {snapshot.status === 'paused' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Game Paused"
          className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-[#08090B]/80 p-4 backdrop-blur-md"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#29221D] bg-[#171411]/95 p-6 text-center shadow-2xl space-y-4">
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#D99A6A]">
                Level {snapshot.level} &middot; {snapshot.floor}F
              </div>
              <h2 className="mt-1 text-2xl font-black text-[#F5F2EF]">GAME PAUSED</h2>
              <p className="text-xs text-[#A49B94] mt-0.5">
                Score: <span className="font-bold text-[#F5F2EF]">{snapshot.score.toLocaleString()}</span>
              </p>
            </div>

            {showSettings ? (
              <div className="space-y-4 text-left">
                <SettingsControls
                  muted={muted}
                  volume={volume}
                  quality={quality}
                  onToggleMute={onToggleMute}
                  onChangeVolume={onChangeVolume}
                  onChangeQuality={onChangeQuality}
                />
                <button
                  type="button"
                  onClick={() => setShowSettings(false)}
                  className="w-full rounded-xl border border-[#29221D] bg-[#11100F] py-2.5 text-xs font-extrabold text-[#F5F2EF] hover:border-[#A75A32] cursor-pointer"
                >
                  Back
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={onResume}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#A75A32] to-[#6E3218] border border-[#D99A6A]/45 py-3 text-sm font-black uppercase tracking-wider text-[#F5F2EF] hover:from-[#C4774A] cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-[#F5F2EF]" /> Resume
                </button>

                <button
                  type="button"
                  onClick={onRestart}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#29221D] bg-[#11100F] py-2.5 text-xs font-extrabold text-[#F5F2EF] hover:border-[#A75A32] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#D99A6A]" /> Restart
                </button>

                <button
                  type="button"
                  onClick={() => setShowSettings(true)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#29221D] bg-[#11100F] py-2.5 text-xs font-extrabold text-[#F5F2EF] hover:border-[#A75A32] cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 text-[#D99A6A]" /> Audio &amp; Graphics
                </button>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onReturnToMenu}
                    className="rounded-xl border border-[#29221D] bg-[#11100F] py-2.5 text-xs font-bold text-[#A49B94] hover:text-[#F5F2EF] cursor-pointer"
                  >
                    Level Menu
                  </button>
                  <button
                    type="button"
                    onClick={onExitToLobby}
                    className="rounded-xl border border-rose-500/35 bg-rose-500/10 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/20 cursor-pointer"
                  >
                    Exit Lobby
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================
          GAME OVER OVERLAY
         =================================================================== */}
      {snapshot.status === 'gameover' && showGameOverCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Game Over"
          className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-[#08090B]/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#A75A32]/50 bg-[#171411]/95 p-6 text-center shadow-2xl space-y-5">
            <div className="space-y-1.5">
              {snapshot.isNewBestScore && snapshot.score > 0 ? (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#D99A6A]/50 bg-[#421E12] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#D99A6A]">
                  <Award className="w-3.5 h-3.5" /> New Record
                </div>
              ) : (
                <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#A75A32]">
                  TOWER COMPLETE
                </div>
              )}
              <h2 className="text-3xl font-black text-[#F5F2EF]">GAME OVER</h2>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-left">
              <div className="rounded-xl border border-[#29221D] bg-[#11100F] p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#A49B94]">Score</div>
                <div className="mt-0.5 text-2xl font-black text-[#D99A6A] tabular-nums">
                  {snapshot.score.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl border border-[#29221D] bg-[#11100F] p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#A49B94]">Best</div>
                <div className="mt-0.5 text-2xl font-black text-[#F5F2EF] tabular-nums">
                  {snapshot.bestScore.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl border border-[#29221D] bg-[#11100F] p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#A49B94]">Height</div>
                <div className="mt-0.5 text-base font-black text-[#F5F2EF]">
                  Lv.{snapshot.level} <span className="text-xs font-semibold text-[#A49B94]">({snapshot.floor}F)</span>
                </div>
              </div>
              <div className="rounded-xl border border-[#29221D] bg-[#11100F] p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#A49B94]">Perfects</div>
                <div className="mt-0.5 text-base font-black text-emerald-400">
                  {snapshot.perfectCount} <span className="text-xs font-semibold text-[#A49B94]">(Best &times;{snapshot.bestCombo})</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#A75A32] to-[#6E3218] border border-[#D99A6A]/45 py-3 text-sm font-black uppercase tracking-wider text-[#F5F2EF] hover:from-[#C4774A] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Play Again
              </button>
              <button
                type="button"
                onClick={onExitToLobby}
                className="inline-flex flex-1 items-center justify-center rounded-xl border border-[#29221D] bg-[#11100F] py-3 text-xs font-extrabold text-[#A49B94] hover:text-[#F5F2EF] cursor-pointer"
              >
                Return to Lobby
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SettingsControls({
  muted,
  volume,
  quality,
  onToggleMute,
  onChangeVolume,
  onChangeQuality,
}: {
  muted: boolean;
  volume: number;
  quality: GraphicsQuality;
  onToggleMute: () => void;
  onChangeVolume: (v: number) => void;
  onChangeQuality: (q: GraphicsQuality) => void;
}) {
  return (
    <div className="space-y-3 text-xs font-bold text-[#F5F2EF]">
      <div className="flex items-center justify-between">
        <span>Sound Effects</span>
        <button
          type="button"
          onClick={onToggleMute}
          className={`rounded-lg px-3 py-1 text-[11px] font-black cursor-pointer ${
            muted
              ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40'
              : 'bg-[#421E12] text-[#D99A6A] border border-[#A75A32]'
          }`}
        >
          {muted ? 'MUTED' : 'ACTIVE'}
        </button>
      </div>

      <label className="block space-y-1">
        <div className="flex justify-between text-[#A49B94]">
          <span>Volume</span>
          <span className="text-[#F5F2EF]">{Math.round(volume * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          onChange={(e) => onChangeVolume(Number(e.target.value))}
          className="w-full accent-[#A75A32] cursor-pointer"
        />
      </label>

      <div className="space-y-1.5">
        <div className="text-[#A49B94]">3D Graphics Quality</div>
        <div className="grid grid-cols-3 gap-1.5">
          {(['low', 'medium', 'high'] as const).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onChangeQuality(q)}
              className={`rounded-lg py-1.5 text-[11px] font-black uppercase cursor-pointer ${
                quality === q
                  ? 'bg-[#6E3218] text-[#F5F2EF] border border-[#A75A32]'
                  : 'border border-[#29221D] bg-[#11100F] text-[#A49B94] hover:text-[#F5F2EF]'
              }`}
            >
              {q}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
