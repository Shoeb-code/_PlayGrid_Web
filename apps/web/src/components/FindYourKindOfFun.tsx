'use client';

import type {
  CategoryExplorerItem,
  CategorySummary,
  GameRegistryEntry,
  HomepageCategoriesConfig,
} from '@playgrid/shared-types';
import { createDefaultHomepageCategoriesConfig } from '@playgrid/shared-types';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getDefaultCategoryIllustration,
  type ResolvedCategoryCard,
  WheelCategoryCard,
} from '@/components/CategoryCard';

const SWISS_EASE = [0.22, 1, 0.36, 1] as const;

type ViewportTier = 'mobile' | 'tablet' | 'desktop';

function normalizeAngle180(deg: number): number {
  let d = ((deg % 360) + 540) % 360 - 180;
  if (d === -180) d = 180;
  return d;
}

function modIndex(i: number, n: number): number {
  if (n <= 0) return 0;
  return ((i % n) + n) % n;
}

/** Regular polygonal cylindrical radius formula R = (cardW / 2) / tan(PI / N) + controlled spacing factor */
function computeBalancedRadius(cardWidth: number, count: number, spacingMultiplier = 1.09): number {
  if (count <= 2) return Math.round(cardWidth * 1.15);
  const inscribedRadius = (cardWidth / 2) / Math.tan(Math.PI / count);
  return Math.round(inscribedRadius * spacingMultiplier);
}

function resolveSectionSpacing(preset: HomepageCategoriesConfig['sectionSpacing']): string {
  switch (preset) {
    case 'compact':
      return 'py-16 sm:py-20';
    case 'spacious':
      return 'py-28 sm:py-36 lg:py-40';
    case 'editorial':
    default:
      return 'py-22 sm:py-28 lg:py-32';
  }
}

function resolveSectionBackground(bg: HomepageCategoriesConfig['backgroundStyle']): string {
  switch (bg) {
    case 'slate-dark':
      return 'bg-[#100F0D]';
    case 'gradient-subtle':
      return 'bg-[linear-gradient(180deg,#100F0D_0%,#08090B_52%,#100F0D_100%)]';
    case 'obsidian':
    default:
      return 'bg-[#08090B]';
  }
}

export function FindYourKindOfFun({
  categories,
  games,
  config,
  loading = false,
  isPreview = false,
  previewDevice = 'desktop',
}: {
  categories: CategorySummary[];
  games: GameRegistryEntry[];
  config?: HomepageCategoriesConfig | null;
  loading?: boolean;
  isPreview?: boolean;
  previewDevice?: 'desktop' | 'tablet' | 'mobile';
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const rotorRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<Array<HTMLDivElement | null>>([]);
  const frameRefs = useRef<Array<HTMLDivElement | null>>([]);
  const veilRefs = useRef<Array<HTMLDivElement | null>>([]);

  const [tier, setTier] = useState<ViewportTier>('desktop');

  const cfg: HomepageCategoriesConfig = useMemo(
    () => config ?? createDefaultHomepageCategoriesConfig(categories, games),
    [config, categories, games]
  );

  useEffect(() => {
    if (isPreview) {
      setTier(previewDevice);
      return;
    }
    const updateTier = () => {
      const w = window.innerWidth;
      if (w < 640) setTier('mobile');
      else if (w < 1024) setTier('tablet');
      else setTier('desktop');
    };
    updateTier();
    window.addEventListener('resize', updateTier);
    return () => window.removeEventListener('resize', updateTier);
  }, [isPreview, previewDevice]);

  // Real published game counts dynamically derived from database
  const gameCountMap = useMemo(() => {
    const counts = new Map<string, number>();
    for (const g of games) {
      if (g.status !== 'published') continue;
      for (const c of g.categories) {
        counts.set(c, (counts.get(c) ?? 0) + 1);
      }
    }
    return counts;
  }, [games]);

  const resolvedCards = useMemo<ResolvedCategoryCard[]>(() => {
    const catBySlug = new Map(categories.map((c) => [c.slug, c]));

    const buildCard = (
      item: CategoryExplorerItem,
      cat: CategorySummary,
      count: number
    ): ResolvedCategoryCard => {
      const displayName = item.customName.trim() || cat.name;
      const displayDescription = item.customDescription.trim() || cat.description;
      const destination = item.destination.trim() || `/category/${cat.slug}`;
      const illustrationSrc =
        item.customIllustration.trim() || getDefaultCategoryIllustration(cat.slug);
      return {
        category: cat,
        cmsItem: item,
        displayName,
        displayDescription,
        destination,
        illustrationSrc,
        imagePositionX: item.imagePositionX,
        imagePositionY: item.imagePositionY,
        imageScale: item.imageScale,
        altText:
          item.altText.trim() ||
          `${displayName} stylized 3D game category illustration`,
        gameCount: count,
      };
    };

    const result: ResolvedCategoryCard[] = [];
    const seen = new Set<string>();

    for (const item of cfg.items) {
      if (!item.enabled) continue;
      const cat = catBySlug.get(item.categorySlug);
      if (!cat || seen.has(cat.slug)) continue;
      const count = gameCountMap.get(cat.slug) ?? cat.gameCount ?? 0;
      if (count <= 0) continue;
      seen.add(cat.slug);
      result.push(buildCard(item, cat, count));
    }

    if (result.length === 0 && cfg.items.length === 0) {
      for (const cat of categories) {
        if (seen.has(cat.slug)) continue;
        const count = gameCountMap.get(cat.slug) ?? cat.gameCount ?? 0;
        if (count <= 0) continue;
        seen.add(cat.slug);
        result.push({
          category: cat,
          displayName: cat.name,
          displayDescription: cat.description,
          destination: `/category/${cat.slug}`,
          illustrationSrc: getDefaultCategoryIllustration(cat.slug),
          imagePositionX: 50,
          imagePositionY: 50,
          imageScale: 1,
          altText: `${cat.name} stylized 3D game category illustration`,
          gameCount: count,
        });
      }
    }

    return result;
  }, [cfg.items, categories, gameCountMap]);

  const total = resolvedCards.length;
  const angleStep = total > 0 ? 360 / total : 360;

  // Fixed, stable cylindrical geometry (never modified by cursor position)
  const wheelMetrics = useMemo(() => {
    const baseW = Math.max(300, Math.min(360, cfg.cardWidthDesktop || 316));
    const baseH = Math.max(376, Math.min(440, cfg.cardHeightDesktop || 392));
    const basePerspective = cfg.perspectiveDepth || 1180;

    if (tier === 'mobile') {
      const cardW = Math.round(baseW * 0.6);
      const cardH = Math.round(baseH * 0.65);
      const formulaR = computeBalancedRadius(cardW, total, 1.07);
      return {
        cardW,
        cardH,
        radius: formulaR,
        perspective: Math.max(760, Math.round(basePerspective * 0.68)),
        stageHeight: cardH + 98,
        baseTiltX: -7.5,
        basePerspectiveY: 22,
        dragSensitivity: 0.36,
        trackpadSensitivity: 0.28,
      };
    }
    if (tier === 'tablet') {
      const cardW = Math.round(baseW * 0.78);
      const cardH = Math.round(baseH * 0.8);
      const formulaR = computeBalancedRadius(cardW, total, 1.09);
      return {
        cardW,
        cardH,
        radius: formulaR,
        perspective: Math.max(920, Math.round(basePerspective * 0.82)),
        stageHeight: cardH + 124,
        baseTiltX: -8,
        basePerspectiveY: 20,
        dragSensitivity: 0.3,
        trackpadSensitivity: 0.24,
      };
    }

    const formulaR = computeBalancedRadius(baseW, total, 1.1);
    const radius = cfg.wheelRadiusDesktop
      ? Math.max(formulaR - 20, Math.min(formulaR + 65, cfg.wheelRadiusDesktop))
      : formulaR;

    return {
      cardW: baseW,
      cardH: baseH,
      radius,
      perspective: basePerspective,
      stageHeight: baseH + 148,
      baseTiltX: -8.5,
      basePerspectiveY: 19,
      dragSensitivity: 0.26,
      trackpadSensitivity: 0.22,
    };
  }, [
    cfg.wheelRadiusDesktop,
    cfg.cardWidthDesktop,
    cfg.cardHeightDesktop,
    cfg.perspectiveDepth,
    tier,
    total,
  ]);

  // One shared horizontal rotation state; rotates ONLY via arrows, mouse drag, horizontal trackpad, touch swipe, or keyboard arrows
  const currentAngleRef = useRef(0);
  const momentumVelRef = useRef(0);
  const targetAngleRef = useRef<number | null>(null);
  const targetSlotRef = useRef<number | null>(null);
  const isDraggingRef = useRef(false);
  const suppressClickRef = useRef(false);
  const activeIdxRef = useRef(0);
  const trackpadSnapTimerRef = useRef<number | null>(null);
  const rafActiveRef = useRef(false);
  const ensureLoopRef = useRef<() => void>(() => {});

  const [activeIndex, setActiveIndex] = useState(0);

  const dragStateRef = useRef({
    pointerId: -1,
    active: false,
    engaged: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    startAngle: 0,
    lastTime: 0,
    velocityDegPerSec: 0,
  });

  // Pure static rotor transform + purely explicit horizontal rotateY(deg)
  const applyWheelTransform = useCallback(
    (deg: number) => {
      if (rotorRef.current) {
        rotorRef.current.style.transform = `translateZ(${-wheelMetrics.radius}px) rotateX(${wheelMetrics.baseTiltX}deg) rotateY(${(-deg).toFixed(3)}deg)`;
      }
      if (total <= 0) return;

      const nearestSlot = Math.round(deg / angleStep);
      const nextActive = modIndex(nearestSlot, total);
      if (nextActive !== activeIdxRef.current) {
        activeIdxRef.current = nextActive;
        setActiveIndex(nextActive);
      }

      for (let i = 0; i < total; i++) {
        const slotEl = slotRefs.current[i];
        const frameEl = frameRefs.current[i];
        const veilEl = veilRefs.current[i];
        const baseTheta = i * angleStep;
        const relDeg = normalizeAngle180(baseTheta - deg);
        const absDeg = Math.abs(relDeg);
        const rad = (relDeg * Math.PI) / 180;
        const cos = Math.cos(rad);
        const frontness = (cos + 1) * 0.5;

        const extraYaw = Math.sin(rad) * 10;
        const scale = 0.84 + 0.19 * Math.pow(frontness, 1.35);
        const zBoost = frontness > 0.88 ? (frontness - 0.88) * 160 : 0;
        const yLift = frontness > 0.88 ? -(frontness - 0.88) * 34 : (1 - frontness) * -8;

        if (slotEl) {
          slotEl.style.zIndex = String(Math.round(100 + cos * 85));
        }
        if (frameEl) {
          frameEl.style.transform = `rotateY(${extraYaw.toFixed(2)}deg) translateZ(${zBoost.toFixed(1)}px) translateY(${yLift.toFixed(1)}px) scale(${scale.toFixed(3)})`;
        }
        if (veilEl) {
          const dimOpacity = absDeg < 16 ? 0 : Math.min(0.62, (1 - frontness) * 0.66);
          veilEl.style.opacity = dimOpacity.toFixed(3);
        }
      }
    },
    [angleStep, total, wheelMetrics.baseTiltX, wheelMetrics.radius]
  );

  useEffect(() => {
    applyWheelTransform(currentAngleRef.current);
  }, [applyWheelTransform, total]);

  // Demand-driven rAF loop: runs ONLY while settling momentum or animating an explicit snap, then stops cleanly!
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      let keepRunning = false;

      if (!isDraggingRef.current) {
        if (Math.abs(momentumVelRef.current) > 14) {
          currentAngleRef.current += momentumVelRef.current * dt;
          momentumVelRef.current *= Math.exp(-5.6 * dt);
          if (Math.abs(momentumVelRef.current) <= 14) {
            momentumVelRef.current = 0;
            const nearest = Math.round(currentAngleRef.current / angleStep);
            targetSlotRef.current = nearest;
            targetAngleRef.current = nearest * angleStep;
          }
          applyWheelTransform(currentAngleRef.current);
          keepRunning = true;
        } else if (targetAngleRef.current !== null) {
          const diff = targetAngleRef.current - currentAngleRef.current;
          if (Math.abs(diff) < 0.06) {
            currentAngleRef.current = targetAngleRef.current;
            targetAngleRef.current = null;
            targetSlotRef.current = null;
          } else {
            const easeSpeed = prefersReducedMotion ? 1 : Math.min(1, dt * 8.8);
            currentAngleRef.current += diff * easeSpeed;
            keepRunning = true;
          }
          applyWheelTransform(currentAngleRef.current);
        }
      }

      if (keepRunning) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafActiveRef.current = false;
      }
    };

    ensureLoopRef.current = () => {
      if (rafActiveRef.current || total <= 0) return;
      rafActiveRef.current = true;
      lastTs = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    // If a target or velocity was already active when effect re-bound, resume settling
    if (targetAngleRef.current !== null || Math.abs(momentumVelRef.current) > 14) {
      ensureLoopRef.current();
    }

    return () => {
      cancelAnimationFrame(rafId);
      rafActiveRef.current = false;
    };
  }, [angleStep, applyWheelTransform, prefersReducedMotion, total]);

  const snapToDelta = useCallback(
    (deltaSteps: number) => {
      if (total <= 0) return;
      momentumVelRef.current = 0;
      const baseSlot =
        targetSlotRef.current !== null
          ? targetSlotRef.current
          : Math.round(currentAngleRef.current / angleStep);
      const nextSlot = baseSlot + deltaSteps;
      targetSlotRef.current = nextSlot;
      targetAngleRef.current = nextSlot * angleStep;
      ensureLoopRef.current();
    },
    [angleStep, total]
  );

  const rotateToCategoryIndex = useCallback(
    (targetIdx: number) => {
      if (total <= 0) return;
      momentumVelRef.current = 0;
      const curSlot =
        targetSlotRef.current !== null
          ? targetSlotRef.current
          : Math.round(currentAngleRef.current / angleStep);
      const curMod = modIndex(curSlot, total);
      let diff = targetIdx - curMod;
      if (diff > total / 2) diff -= total;
      if (diff < -total / 2) diff += total;
      const nextSlot = curSlot + diff;
      targetSlotRef.current = nextSlot;
      targetAngleRef.current = nextSlot * angleStep;
      ensureLoopRef.current();
    },
    [angleStep, total]
  );

  // Window-bound drag & touch-swipe rotation (zero movement on ordinary cursor motion)
  const dragSensitivityRef = useRef(wheelMetrics.dragSensitivity);
  dragSensitivityRef.current = wheelMetrics.dragSensitivity;
  const trackpadSensitivityRef = useRef(wheelMetrics.trackpadSensitivity);
  trackpadSensitivityRef.current = wheelMetrics.trackpadSensitivity;
  const applyRef = useRef(applyWheelTransform);
  applyRef.current = applyWheelTransform;

  const endWindowDrag = useCallback(
    (pointerId: number, cancelled: boolean) => {
      const st = dragStateRef.current;
      if (!st.active || pointerId !== st.pointerId) return;
      st.active = false;
      isDraggingRef.current = false;
      document.body.style.cursor = '';

      if (st.engaged) {
        st.engaged = false;
        const clampedVel = cancelled
          ? 0
          : Math.max(-440, Math.min(440, st.velocityDegPerSec));
        if (Math.abs(clampedVel) > 22) {
          momentumVelRef.current = clampedVel;
        } else {
          momentumVelRef.current = 0;
          const nearest = Math.round(currentAngleRef.current / angleStep);
          targetSlotRef.current = nearest;
          targetAngleRef.current = nearest * angleStep;
        }
        ensureLoopRef.current();
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 120);
      }
    },
    [angleStep]
  );

  useEffect(() => {
    const onWinPointerMove = (e: PointerEvent) => {
      const st = dragStateRef.current;
      if (!st.active || e.pointerId !== st.pointerId) return;

      const dx = e.clientX - st.startX;
      const dy = e.clientY - st.startY;

      if (!st.engaged) {
        if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
        if (Math.abs(dy) > Math.abs(dx) * 1.15) {
          // Vertical gesture — release drag and allow normal webpage scrolling
          st.active = false;
          return;
        }
        st.engaged = true;
        isDraggingRef.current = true;
        suppressClickRef.current = true;
        document.body.style.cursor = 'grabbing';
      }

      const now = performance.now();
      const dt = Math.max(0.008, (now - st.lastTime) / 1000);
      const stepDeg = (e.clientX - st.lastX) * -dragSensitivityRef.current;
      const instantVel = stepDeg / dt;
      st.velocityDegPerSec = st.velocityDegPerSec * 0.45 + instantVel * 0.55;
      st.lastX = e.clientX;
      st.lastTime = now;

      currentAngleRef.current = st.startAngle + dx * -dragSensitivityRef.current;
      applyRef.current(currentAngleRef.current);
    };

    const onWinPointerUp = (e: PointerEvent) => endWindowDrag(e.pointerId, false);
    const onWinPointerCancel = (e: PointerEvent) => endWindowDrag(e.pointerId, true);

    window.addEventListener('pointermove', onWinPointerMove);
    window.addEventListener('pointerup', onWinPointerUp);
    window.addEventListener('pointercancel', onWinPointerCancel);

    return () => {
      window.removeEventListener('pointermove', onWinPointerMove);
      window.removeEventListener('pointerup', onWinPointerUp);
      window.removeEventListener('pointercancel', onWinPointerCancel);
      document.body.style.cursor = '';
    };
  }, [endWindowDrag]);

  // Intentional horizontal trackpad scroll rotates wheel; vertical scroll scrolls webpage normally
  useEffect(() => {
    const el = stageRef.current;
    if (!el || total <= 1) return;

    const onWheel = (e: WheelEvent) => {
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      // Ignore vertical or noisy micro-gestures so normal page scrolling is uninterrupted
      if (absX < 3 || absX <= absY * 1.15) return;

      e.preventDefault();
      momentumVelRef.current = 0;
      targetAngleRef.current = null;
      targetSlotRef.current = null;

      currentAngleRef.current += e.deltaX * trackpadSensitivityRef.current;
      applyRef.current(currentAngleRef.current);

      if (trackpadSnapTimerRef.current !== null) {
        window.clearTimeout(trackpadSnapTimerRef.current);
      }
      trackpadSnapTimerRef.current = window.setTimeout(() => {
        trackpadSnapTimerRef.current = null;
        const nearest = Math.round(currentAngleRef.current / angleStep);
        targetSlotRef.current = nearest;
        targetAngleRef.current = nearest * angleStep;
        ensureLoopRef.current();
      }, 150);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (isDraggingRef.current && e.cancelable) {
        e.preventDefault();
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });

    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchmove', onTouchMove);
      if (trackpadSnapTimerRef.current !== null) {
        window.clearTimeout(trackpadSnapTimerRef.current);
        trackpadSnapTimerRef.current = null;
      }
    };
  }, [angleStep, total]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (total <= 1) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    momentumVelRef.current = 0;
    targetAngleRef.current = null;
    targetSlotRef.current = null;
    const now = performance.now();
    dragStateRef.current = {
      pointerId: e.pointerId,
      active: true,
      engaged: false,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      startAngle: currentAngleRef.current,
      lastTime: now,
      velocityDegPerSec: 0,
    };
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      snapToDelta(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      snapToDelta(1);
    }
  };

  if (!cfg.isEnabled && !isPreview) {
    return null;
  }

  const activeCategory = resolvedCards[activeIndex] ?? resolvedCards[0];
  const animateEntrance = !prefersReducedMotion && !isPreview && cfg.animationIntensity !== 'minimal';
  const spacingCls = isPreview ? 'py-8' : resolveSectionSpacing(cfg.sectionSpacing);
  const bgCls = resolveSectionBackground(cfg.backgroundStyle);

  return (
    <section
      ref={sectionRef}
      id="categories"
      aria-labelledby="find-your-kind-of-fun-heading"
      className={`${bgCls} border-b border-[#29221D] scroll-mt-20 overflow-x-clip ${spacingCls}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-16">
        {/* Swiss Editorial Section Header */}
        <motion.div
          initial={animateEntrance ? { opacity: 0, y: 20 } : false}
          whileInView={animateEntrance ? { opacity: 1, y: 0 } : undefined}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.52, ease: SWISS_EASE }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#29221D] pb-7 sm:pb-9"
        >
          <div className="space-y-3 max-w-2xl">
            {cfg.eyebrowText.trim() && (
              <div className="flex items-center gap-3">
                <span className="w-7 h-[1.5px] bg-[#A75A32]" aria-hidden="true" />
                <span className="text-[11px] font-extrabold uppercase tracking-[0.26em] text-[#A75A32]">
                  {cfg.eyebrowText}
                </span>
              </div>
            )}

            <h2
              id="find-your-kind-of-fun-heading"
              className={`font-black text-[#F5F2EF] tracking-[-0.03em] leading-[0.98] ${
                tier === 'mobile'
                  ? 'text-3xl sm:text-4xl'
                  : 'text-4xl sm:text-5xl lg:text-[3.5rem]'
              }`}
            >
              {cfg.heading}
            </h2>
          </div>

          <Link
            href={isPreview ? '#' : cfg.viewAllHref}
            onClick={isPreview ? (e) => e.preventDefault() : undefined}
            className="group inline-flex items-center gap-2.5 self-start md:self-auto pb-1.5 border-b border-[#6E3218] hover:border-[#A75A32] text-xs sm:text-sm font-extrabold uppercase tracking-[0.14em] text-[#F5F2EF] hover:text-[#A75A32] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
          >
            <span>{cfg.viewAllLabel}</span>
            <ArrowRight className="w-4 h-4 text-[#A75A32] transition-transform duration-300 group-hover:translate-x-1.5" />
          </Link>
        </motion.div>

        {/* Stable Physical 3D Cylindrical Wheel Structure */}
        {loading ? (
          <div className="h-[440px] rounded-2xl bg-[#141210] border border-[#29221D] animate-pulse" />
        ) : resolvedCards.length === 0 ? (
          <div className="rounded-2xl bg-[#141210] border border-[#29221D] p-12 text-center space-y-2">
            <p className="text-sm font-bold text-[#F5F2EF]">No active categories configured</p>
            <p className="text-xs text-[#A49B93]">
              Enable categories with published games inside Website Management.
            </p>
          </div>
        ) : (
          <motion.div
            initial={animateEntrance ? { opacity: 0, scale: 0.96 } : false}
            whileInView={animateEntrance ? { opacity: 1, scale: 1 } : undefined}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.58, ease: SWISS_EASE }}
            className="space-y-10 sm:space-y-12"
          >
            {/* Outer Framed Wrapper with Arrow Controls Outside the Wheel */}
            <div className="relative max-w-6xl mx-auto px-0 sm:px-14 lg:px-16">
              {total > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => snapToDelta(-1)}
                    aria-label="Rotate wheel to previous category"
                    className="hidden sm:flex absolute left-0 top-1/2 -translate-y-1/2 z-[220] w-11 h-11 lg:w-12 lg:h-12 rounded-xl bg-[#141210] border border-[#29221D] hover:border-[#A75A32] text-[#F5F2EF] hover:text-[#A75A32] shadow-[0_14px_30px_rgba(0,0,0,0.85)] items-center justify-center transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => snapToDelta(1)}
                    aria-label="Rotate wheel to next category"
                    className="hidden sm:flex absolute right-0 top-1/2 -translate-y-1/2 z-[220] w-11 h-11 lg:w-12 lg:h-12 rounded-xl bg-[#141210] border border-[#29221D] hover:border-[#A75A32] text-[#F5F2EF] hover:text-[#A75A32] shadow-[0_14px_30px_rgba(0,0,0,0.85)] items-center justify-center transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32]"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              <div
                ref={stageRef}
                role="region"
                aria-roledescription="carousel"
                aria-label="360-degree 3D rotating category wheel"
                tabIndex={0}
                onKeyDown={handleKeyDown}
                onDragStart={(e) => e.preventDefault()}
                onPointerDown={handlePointerDown}
                onClickCapture={handleClickCapture}
                style={{
                  height: wheelMetrics.stageHeight,
                  perspective: `${wheelMetrics.perspective}px`,
                  perspectiveOrigin: `50% ${wheelMetrics.basePerspectiveY}%`,
                }}
                className="relative w-full flex items-center justify-center overflow-visible touch-pan-y select-none cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A75A32] rounded-3xl"
              >
                {/* Grounded Studio Floor Ambient Shadow */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-10 sm:inset-x-20 bottom-2 h-20 rounded-[100%] bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.9)_0%,rgba(8,9,11,0)_72%)] blur-xl"
                />

                {/* Connected 3D Cylindrical Drum Rotor (stable transform, only horizontal rotateY changes) */}
                <div
                  ref={rotorRef}
                  style={{
                    width: wheelMetrics.cardW,
                    height: wheelMetrics.cardH,
                    transformStyle: 'preserve-3d',
                    transformOrigin: '50% 50% 0px',
                    transform: `translateZ(${-wheelMetrics.radius}px) rotateX(${wheelMetrics.baseTiltX}deg) rotateY(0deg)`,
                  }}
                  className="relative will-change-transform"
                >
                  {/* Cylindrical Lower Orbital Ring */}
                  <div
                    aria-hidden="true"
                    style={{
                      width: wheelMetrics.radius * 2.04,
                      height: wheelMetrics.radius * 2.04,
                      left: '50%',
                      top: '50%',
                      marginLeft: -wheelMetrics.radius * 1.02,
                      marginTop: -wheelMetrics.radius * 1.02,
                      transform: `translateY(${wheelMetrics.cardH * 0.55}px) rotateX(90deg)`,
                      transformStyle: 'preserve-3d',
                    }}
                    className="pointer-events-none absolute rounded-full border border-[#6E3218]/35 bg-[radial-gradient(circle_at_center,rgba(8,9,11,0.95)_36%,rgba(20,18,16,0.75)_72%,rgba(110,50,24,0.1)_96%,transparent_100%)]"
                  >
                    <div className="absolute inset-8 rounded-full border border-[#29221D]/75" />
                  </div>

                  {/* Cylindrical Crown Ring */}
                  <div
                    aria-hidden="true"
                    style={{
                      width: wheelMetrics.radius * 1.98,
                      height: wheelMetrics.radius * 1.98,
                      left: '50%',
                      top: '50%',
                      marginLeft: -wheelMetrics.radius * 0.99,
                      marginTop: -wheelMetrics.radius * 0.99,
                      transform: `translateY(${-wheelMetrics.cardH * 0.53}px) rotateX(90deg)`,
                    }}
                    className="pointer-events-none absolute rounded-full border border-[#29221D]/55"
                  />

                  {/* 3D Category Panels */}
                  {resolvedCards.map((entry, idx) => {
                    const theta = idx * angleStep;
                    const isActive = idx === activeIndex;
                    return (
                      <div
                        key={entry.category.slug}
                        ref={(el) => {
                          slotRefs.current[idx] = el;
                        }}
                        style={{
                          position: 'absolute',
                          left: 0,
                          top: 0,
                          width: wheelMetrics.cardW,
                          height: wheelMetrics.cardH,
                          transformStyle: 'preserve-3d',
                          transform: `rotateY(${theta}deg) translateZ(${wheelMetrics.radius}px)`,
                        }}
                      >
                        <WheelCategoryCard
                          entry={entry}
                          width={wheelMetrics.cardW}
                          height={wheelMetrics.cardH}
                          isActive={isActive}
                          shadowIntensity={cfg.shadowIntensity}
                          isPreview={isPreview}
                          compact={tier === 'mobile'}
                          onSelectInactive={() => rotateToCategoryIndex(idx)}
                          cardFrameRef={(el) => {
                            frameRefs.current[idx] = el;
                          }}
                          veilRef={(el) => {
                            veilRefs.current[idx] = el;
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Active Category Title & Short Description Below Wheel (No Filter Buttons) */}
            <div className="flex flex-col items-center gap-4 text-center max-w-xl mx-auto">
              {total > 1 && (
                <div className="flex sm:hidden items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => snapToDelta(-1)}
                    aria-label="Rotate wheel to previous category"
                    className="w-10 h-10 rounded-xl bg-[#141210] border border-[#29221D] text-[#F5F2EF] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#A49B93] tabular-nums">
                    {activeIndex + 1} / {total}
                  </span>
                  <button
                    type="button"
                    onClick={() => snapToDelta(1)}
                    aria-label="Rotate wheel to next category"
                    className="w-10 h-10 rounded-xl bg-[#141210] border border-[#29221D] text-[#F5F2EF] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {activeCategory && (
                <div className="space-y-2">
                  <h3 className="text-xl sm:text-2xl font-black tracking-[-0.02em] text-[#F5F2EF]">
                    {activeCategory.displayName}
                  </h3>
                  <p className="text-sm text-[#A49B93] leading-relaxed">
                    {activeCategory.displayDescription}
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </section>
  );
}
