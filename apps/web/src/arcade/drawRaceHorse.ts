const body = new Path2D('M-46-7C-41-18-27-21-14-16C-2-12 11-13 22-18C35-24 43-9 38 1C33 8 24 9 13 9C-3 11-15 8-23 11C-33 15-46 8-46-7Z');
const neck = new Path2D('M19-9C25-17 32-25 34-36L43-41C47-33 47-24 40-15L35 0Z');
const head = new Path2D('M33-34L33-45L40-40L46-42L48-37Q54-35 57-31L64-27Q65-23 61-21L54-21L43-27Q36-27 33-34Z');
const mane = new Path2D('M34-40Q30-36 28-29L21-19L15-15L23-15L30-19L32-16Q38-24 40-35Z');
const muscle = new Path2D('M-40-6Q-36-14-28-13Q-20-12-20-6Q-26-8-29-1Q-32 4-39 2Z');
const saddle = new Path2D('M-17-15Q-6-13 11-16L9 2L-10 4Z');
const jacket = new Path2D('M-1-33Q6-38 14-37L20-29L10-23L1-20L-8-22Z');
const helmet = new Path2D('M14-39Q14-48 23-47Q31-47 32-40L35-38L29-36L16-36Z');

export const raceSilks = ['#f3c474', '#78d6cb', '#f69482', '#bfc8ff', '#bad58a','#af8bed','#fbb281','#93dfff','#deff91','#ff92bc','#f8ece4','#96beed','#d4ac69','#a1ecc2','#ff8761'] as const;
const coats = [
  { main: '#a15c33', shadow: '#532a22', highlight: '#edaa66', mane: '#30211f' },
  { main: '#474653', shadow: '#22232d', highlight: '#9d93a0', mane: '#1b1a22' },
  { main: '#a24830', shadow: '#53231f', highlight: '#e9915d', mane: '#4b2524' },
  { main: '#b7b3a5', shadow: '#6a6570', highlight: '#efe1c4', mane: '#706e6b' },
  { main: '#bb884b', shadow: '#704738', highlight: '#efc77e', mane: '#635037' },
] as const;

function leg(ctx: CanvasRenderingContext2D, x: number, phase: number, running: boolean, rear: boolean, far: boolean, coat: typeof coats[number]) {
  const swing = running ? Math.cos(phase) : (far ? -.25 : .12);
  const lift = running ? Math.max(0, Math.sin(phase)) : 0;
  const kneeX = x + swing * 13 + (rear ? -7 : 2);
  const kneeY = 20 - lift * 6;
  const hoofX = kneeX + swing * 11 + lift * (rear ? 12 : -15);
  const hoofY = 37 - lift * 13;
  ctx.save();
  ctx.globalAlpha = far ? .85 : 1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = coat.shadow;
  ctx.lineWidth = rear ? 8 : 7;
  ctx.beginPath();
  ctx.moveTo(x, 3);
  ctx.lineTo(kneeX, kneeY);
  ctx.stroke();
  if (!far) {
    ctx.strokeStyle = coat.main;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  ctx.strokeStyle = far ? coat.shadow : coat.main;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(kneeX, kneeY);
  ctx.lineTo(hoofX, hoofY);
  ctx.stroke();
  ctx.strokeStyle = '#251e23';
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(hoofX - 2, hoofY);
  ctx.lineTo(hoofX + 3, hoofY);
  ctx.stroke();
  ctx.restore();
}

export function drawRaceHorse(ctx: CanvasRenderingContext2D, nose: number, lane: number, size: number, index: number, time: number, running: boolean) {
  const coat = coats[index%coats.length]!;
  const silk = raceSilks[index]!;
  const phase = time / (running ? 75 + index%5*2 : 210) + index * 1.5;
  const stride = running ? Math.cos(phase) : 0;
  const bob = running ? -2.9 + Math.sin(phase * 2) * 3.9 : Math.sin(phase) * 1.1;

  ctx.save();
  ctx.translate(nose - size * 63, lane);
  ctx.scale(size, size);
  ctx.fillStyle = '#351e1b52';
  ctx.beginPath();
  ctx.ellipse(-1, 37, 50, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (running) {
    for (let particle = 0; particle < 4; particle++) {
      const age = (time / (380 + particle * 51) + index * .17 + particle * .27) % 1;
      ctx.fillStyle = `rgba(251, 218, 152, ${.62 * (1 - age)})`;
      ctx.beginPath();
      ctx.ellipse(-43 - age * 43, 35 - age * 12 - particle * 1.7, 2 + age * 7, 1.4 + age * 3, -.17, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.translate(0, bob);
  ctx.rotate(stride * .053);

  ctx.strokeStyle = coat.mane;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-40, -10);
  ctx.bezierCurveTo(-53, -18, -60, -3 + stride * 6, -74, 9 + stride * 8);
  ctx.stroke();
  leg(ctx, -30, phase + 2.1, running, true, true, coat);
  leg(ctx, 25, phase - 2.4, running, false, true, coat);

  const bodyShade = ctx.createLinearGradient(0, -38, 0, 20);
  bodyShade.addColorStop(0, coat.highlight);
  bodyShade.addColorStop(.57, coat.main);
  bodyShade.addColorStop(1, coat.shadow);
  ctx.fillStyle = bodyShade;
  ctx.fill(body);
  ctx.fill(neck);
  ctx.fill(head);
  ctx.fillStyle = coat.mane;
  ctx.fill(mane);
  ctx.fillStyle = coat.highlight + '75';
  ctx.fill(muscle);
  ctx.strokeStyle = '#332122';
  ctx.lineWidth = 1.6;
  ctx.stroke(head);
  ctx.fillStyle = '#271e23';
  ctx.fillRect(51, -33, 2.6, 2.6);
  ctx.strokeStyle = silk;
  ctx.beginPath();
  ctx.moveTo(53, -30);
  ctx.lineTo(51, -23);
  ctx.lineTo(18, -27);
  ctx.stroke();

  leg(ctx, -26, phase, running, true, false, coat);
  leg(ctx, 29, phase - .6, running, false, false, coat);

  ctx.fillStyle = silk;
  ctx.fill(saddle);
  ctx.fill(jacket);
  ctx.fill(helmet);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#32262d';
  ctx.stroke(jacket);
  ctx.stroke(helmet);
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = '#e8dbc8';
  ctx.beginPath();
  ctx.moveTo(1, -22);
  ctx.lineTo(12, -14);
  ctx.lineTo(4, -5);
  ctx.stroke();
  ctx.strokeStyle = '#302631';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(4, -6);
  ctx.lineTo(10, -5);
  ctx.stroke();
  ctx.strokeStyle = silk;
  ctx.beginPath();
  ctx.moveTo(16, -32);
  ctx.lineTo(24, -24);
  ctx.lineTo(31, -27);
  ctx.stroke();
  ctx.fillStyle = '#272129';
  ctx.font = '800 10px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(String(index + 1), -5, 0);
  ctx.restore();
}
