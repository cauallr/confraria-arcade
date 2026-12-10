import { useEffect, useRef } from 'react';
import { armPathPoint, ARM_DRAG_CHECKPOINTS } from '@confrade/shared';
import type { ArmDrag } from '@confrade/shared';

export function ArmDragRoute({ test, traced }: { test: ArmDrag; traced: number }) {
  const surface = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = surface.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const paint = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      const ratio = Math.min(devicePixelRatio, 2);
      if (!width || !height) return;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const center = (value: number, size: number) => value * size / 100;
      const path = () => {
        context.beginPath();
        context.moveTo(center(test.start.x, width), center(test.start.y, height));
        context.quadraticCurveTo(center(test.bend.x, width), center(test.bend.y, height), center(test.end.x, width), center(test.end.y, height));
      };
      context.lineCap = 'round';
      context.lineWidth = Math.min(height * .14, 64);
      context.strokeStyle = '#16162ee6';
      path();
      context.stroke();
      context.lineWidth = 2;
      context.strokeStyle = '#f1d2ff80';
      context.setLineDash([4, 8]);
      path();
      context.stroke();
      context.setLineDash([]);
      ARM_DRAG_CHECKPOINTS.forEach((fraction, index) => {
        const point = armPathPoint(test, fraction);
        context.beginPath();
        context.arc(center(point.x, width), center(point.y, height), index < traced ? 7 : 4, 0, Math.PI * 2);
        context.fillStyle = index < traced ? '#a4ffe0' : '#f3d6fa9b';
        context.fill();
      });
    };
    const observer = new ResizeObserver(paint);
    observer.observe(canvas);
    paint();
    return () => observer.disconnect();
  }, [test, traced]);

  return <canvas ref={surface} className="arm-drag-route" aria-hidden="true"/>;
}
