'use client';

import React, { useEffect, useRef, useState } from 'react';
import { mountRobotShowcaseViewer } from '@playgrid/game-robot-balance';

export function RobotShowcaseViewer({
  reducedMotion,
}: {
  reducedMotion: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    return mountRobotShowcaseViewer(canvas, {
      reducedMotion,
      onDragStateChange: setDragging,
    });
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Interactive 3D Robot Balance mechanical showcase — drag to rotate"
      className={`w-full h-full block touch-pan-y select-none ${
        dragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    />
  );
}
