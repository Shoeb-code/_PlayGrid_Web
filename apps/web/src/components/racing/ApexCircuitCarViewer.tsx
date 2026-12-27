'use client';

import React, { useEffect, useRef, useState } from 'react';
import { mountApexShowcaseViewer } from '@playgrid/game-racing-3d';

export function ApexCircuitCarViewer({
  reducedMotion,
}: {
  reducedMotion: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    return mountApexShowcaseViewer(canvas, {
      reducedMotion,
      onDragStateChange: setDragging,
    });
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Interactive 3D Apex Circuit supercar viewer — drag to rotate"
      className={`w-full h-full block touch-pan-y select-none ${
        dragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    />
  );
}
