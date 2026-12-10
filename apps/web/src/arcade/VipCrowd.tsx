import { useEffect, useRef } from 'react';

const shirts = ['#af5065', '#67a39a', '#ae734f', '#cbbb95', '#5f6296', '#806b9d', '#879772'];
const skins = ['#d6a272', '#efc497', '#a97562', '#d08569'];
const hash = (index: number) => ((index * 7919 + 991) % 2077) / 2077;
const people = Array.from({ length: 130 }, (_, index) => ({
  x: hash(index), row: index % 3, phase: hash(index + 139) * Math.PI * 2,
  shirt: shirts[index % shirts.length]!, skin: skins[index % skins.length]!, scale: .75 + hash(index + 82) * .48,
}));

export function VipCrowd({ excited, paused }: { excited: boolean; paused: boolean }) {
  const layer = useRef<HTMLCanvasElement>(null);
  const clock = useRef(0);
  useEffect(() => {
    const canvas = layer.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    let pending = 0;
    let previous = 0;
    const rows = [.31, .49, .955];
    function paint(now: number) {
      pending = 0;
      const width = canvas!.clientWidth;
      const height = canvas!.clientHeight;
      const ratio = Math.min(devicePixelRatio, 2);
      if (canvas!.width !== Math.round(width * ratio) || canvas!.height !== Math.round(height * ratio)) {
        canvas!.width = Math.round(width * ratio);
        canvas!.height = Math.round(height * ratio);
      }
      context!.setTransform(ratio, 0, 0, ratio, 0, 0);
      context!.clearRect(0, 0, width, height);
      if (previous && !paused && !media.matches) clock.current += Math.min(now - previous, 60);
      previous = now;
      for (const person of people) {
        const x = person.x * width;
        const size = Math.min(width / 246, height / 27, 7) * person.scale;
        const bounce = Math.sin(clock.current / (excited ? 125 : 360) + person.phase);
        const y = rows[person.row]! * height + bounce * size * (excited ? .38 : .14);
        context!.globalAlpha = .83;
        context!.fillStyle = person.shirt;
        context!.beginPath();
        context!.ellipse(x, y, size * .71, size * .95, 0, 0, Math.PI * 2);
        context!.fill();
        context!.fillStyle = person.skin;
        context!.beginPath();
        context!.ellipse(x, y - size, size * .43, size * .48, 0, 0, Math.PI * 2);
        context!.fill();
        if (bounce > .52) {
          context!.strokeStyle = person.shirt;
          context!.lineWidth = size * .33;
          context!.lineCap = 'round';
          context!.beginPath();
          context!.moveTo(x + size * .33, y - size * .18);
          context!.lineTo(x + size * .94, y - size * (1.05 + bounce * .8));
          context!.stroke();
        }
      }
      if (!paused && !media.matches) pending = requestAnimationFrame(paint);
    }
    function refresh() { if (!pending) pending = requestAnimationFrame(paint); }
    const observer = new ResizeObserver(refresh);
    observer.observe(canvas);
    media.addEventListener('change', refresh);
    refresh();
    return () => {
      cancelAnimationFrame(pending);
      observer.disconnect();
      media.removeEventListener('change', refresh);
    };
  }, [excited, paused]);
  return <canvas className="vip-crowd" ref={layer} aria-hidden="true"/>;
}
