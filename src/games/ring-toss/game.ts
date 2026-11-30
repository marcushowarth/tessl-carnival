import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const RINGS_PER_ROUND = 8;
/** How close to a bottle's neck a ring must land to drop over it. */
export const NECK_RADIUS = 14;
/** Seconds a ring spends in the air. */
export const FLIGHT_TIME = 0.5;
/** Power meter cycles per second. */
export const POWER_SPEED = 0.8;
export const THROWER = { x: WIDTH / 2, y: HEIGHT - 30 } as const;
/** Where a ring lands at no power and at full power. */
const NEAREST_LANDING = HEIGHT - 80;
const FARTHEST_LANDING = 90;
/** Back row first: bottles further back score more. */
export const ROWS = [
  { y: 140, points: 30 },
  { y: 200, points: 20 },
  { y: 260, points: 10 },
] as const;
const BOTTLES_PER_ROW = 5;
const BOTTLE_SPACING = 100;

export interface Bottle {
  x: number;
  y: number;
  points: number;
  ringed: boolean;
}

export interface Ring {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** 0 when thrown, 1 when it lands. */
  progress: number;
}

export interface RingTossState {
  bottles: Bottle[];
  ring: Ring | null;
  rings: number;
  /** Seconds the power meter has been running. */
  time: number;
  score: number;
  phase: 'playing' | 'over';
}

export function createState(): RingTossState {
  const left = WIDTH / 2 - (BOTTLE_SPACING * (BOTTLES_PER_ROW - 1)) / 2;
  const bottles = ROWS.flatMap((row) =>
    Array.from({ length: BOTTLES_PER_ROW }, (_, i) => ({
      x: left + BOTTLE_SPACING * i,
      y: row.y,
      points: row.points,
      ringed: false,
    })),
  );
  return { bottles, ring: null, rings: RINGS_PER_ROUND, time: 0, score: 0, phase: 'playing' };
}

/** The power meter, from 0 to 1, swinging back and forth over time. */
export function power(state: RingTossState): number {
  return (1 - Math.cos(state.time * POWER_SPEED * Math.PI * 2)) / 2;
}

/** How far up the booth a ring thrown at this power lands. */
export function landingY(throwPower: number): number {
  return NEAREST_LANDING + (FARTHEST_LANDING - NEAREST_LANDING) * throwPower;
}

/** The bottle a ring landing at (x, y) drops over, if any. A ringed bottle takes no more. */
export function bottleAt(state: RingTossState, x: number, y: number): Bottle | undefined {
  return state.bottles.find(
    (bottle) => !bottle.ringed && Math.hypot(x - bottle.x, y - bottle.y) <= NECK_RADIUS,
  );
}

/**
 * Throws one ring at the current power, aimed at `aimX`. Returns false if
 * nothing was thrown: the round is over, no rings are left, or a ring is
 * still in the air.
 */
export function toss(state: RingTossState, aimX: number): boolean {
  if (state.phase !== 'playing' || state.rings === 0 || state.ring) return false;
  state.ring = {
    fromX: THROWER.x,
    fromY: THROWER.y,
    toX: Math.min(Math.max(aimX, 0), WIDTH),
    toY: landingY(power(state)),
    progress: 0,
  };
  state.rings -= 1;
  return true;
}

/** Advances the game by `dt` seconds. */
export function step(state: RingTossState, dt: number): void {
  state.time += dt;

  const ring = state.ring;
  if (ring) {
    ring.progress = Math.min(ring.progress + dt / FLIGHT_TIME, 1);
    if (ring.progress === 1) {
      const bottle = bottleAt(state, ring.toX, ring.toY);
      if (bottle) {
        bottle.ringed = true;
        state.score += bottle.points;
      }
      state.ring = null;
    }
  }

  if (state.rings === 0 && !state.ring) state.phase = 'over';
}

function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.strokeStyle = theme.colors.accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(x, y, size, size * 0.45, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function draw(ctx: CanvasRenderingContext2D, state: RingTossState, aimX: number) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  // Shelves, one per row.
  for (const row of ROWS) {
    ctx.fillStyle = colors.wood;
    ctx.fillRect(120, row.y + 30, WIDTH - 240, 8);
    ctx.fillStyle = colors.muted;
    ctx.font = canvasFont('small');
    ctx.textAlign = 'left';
    ctx.fillText(`${row.points}`, 90, row.y + 36);
  }

  // Bottles: a body below the neck, with the neck at the bottle's point.
  for (const bottle of state.bottles) {
    ctx.fillStyle = colors.water;
    ctx.fillRect(bottle.x - 12, bottle.y + 6, 24, 24);
    ctx.fillRect(bottle.x - 4, bottle.y - 6, 8, 14);
    if (bottle.ringed) drawRing(ctx, bottle.x, bottle.y + 4, NECK_RADIUS);
  }

  // Aim line and where the ring would land at the current power.
  const targetY = landingY(power(state));
  if (state.phase === 'playing' && !state.ring && state.rings > 0) {
    ctx.strokeStyle = colors.muted;
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(THROWER.x, THROWER.y);
    ctx.lineTo(aimX, targetY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = colors.text;
    ctx.beginPath();
    ctx.arc(aimX, targetY, NECK_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
  }

  // The ring in the air, in an arc that shrinks as it travels.
  if (state.ring) {
    const { fromX, fromY, toX, toY, progress } = state.ring;
    const x = fromX + (toX - fromX) * progress;
    const y = fromY + (toY - fromY) * progress - Math.sin(progress * Math.PI) * 80;
    drawRing(ctx, x, y, 22 - 8 * progress);
  }

  // Power meter.
  const meterHeight = 160;
  ctx.fillStyle = colors.surface;
  ctx.fillRect(WIDTH - 40, HEIGHT - 60 - meterHeight, 16, meterHeight);
  ctx.fillStyle = colors.danger;
  const filled = meterHeight * power(state);
  ctx.fillRect(WIDTH - 40, HEIGHT - 60 - filled, 16, filled);

  // Rings left, beside the thrower.
  for (let i = 0; i < state.rings; i++) {
    drawRing(ctx, THROWER.x - 60 - i * 24, THROWER.y, 9);
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Rings ${state.rings}/${RINGS_PER_ROUND}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of rings! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const ringToss: CarnivalGame = {
  id: 'ring-toss',
  name: 'Ring Toss',
  description: 'Land rings on the bottle necks. Bottles further back score more.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    let aimX = WIDTH / 2;

    const toCanvasX = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return ((event.clientX - rect.left) / rect.width) * WIDTH;
    };
    const onMove = (event: PointerEvent) => {
      aimX = toCanvasX(event);
    };
    const onDown = (event: PointerEvent) => {
      aimX = toCanvasX(event);
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        toss(state, aimX);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(ringToss.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aimX);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default ringToss;
