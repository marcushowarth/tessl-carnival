import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const SHOTS_PER_ROUND = 3;
/** How far the marker travels each second, as a share of the frame's width. */
export const MARKER_SPEED = 0.9;
/** Where the flash zone sits for each shot, as a share of the frame's width. */
export const FLASH_ZONES = [0.5, 0.3, 0.72] as const;
/** Half the width of the flash zone: a snap inside it is perfect. */
export const PERFECT_DISTANCE = 0.03;
/** A snap this far from the flash zone's centre, or further, scores nothing. */
export const MISS_DISTANCE = 0.3;
export const PERFECT_POINTS = 100;

export const POSTERS = [
  { id: 'elf', title: 'Elf' },
  { id: 'home-alone', title: 'Home Alone' },
  { id: 'polar-express', title: 'The Polar Express' },
  { id: 'wonderful-life', title: "It's a Wonderful Life" },
] as const;

export type PosterId = (typeof POSTERS)[number]['id'];

const POSTER_WIDTH = 160;
const POSTER_HEIGHT = 220;
const POSTER_GAP = (WIDTH - POSTERS.length * POSTER_WIDTH) / (POSTERS.length + 1);
const POSTER_TOP = 140;

/** Where each poster hangs on the wall while the player picks one. */
export const POSTER_SLOTS = POSTERS.map((_, i) => ({
  x: POSTER_GAP + i * (POSTER_WIDTH + POSTER_GAP),
  y: POSTER_TOP,
  width: POSTER_WIDTH,
  height: POSTER_HEIGHT,
}));

const FRAME = { x: 250, y: 70, width: 300, height: 330 } as const;
const BAR = { x: 100, y: 430, width: 600, height: 24 } as const;
const FLASH_TIME = 0.35;

export interface PhotoBoothState {
  phase: 'choosing' | 'shooting' | 'over';
  poster: PosterId | null;
  /** The timing marker's place across the frame, from 0 (left) to 1 (right). */
  marker: number;
  /** 1 while the marker moves right, -1 while it moves left. */
  direction: 1 | -1;
  /** Points for each shot taken this round. */
  shots: number[];
  score: number;
  /** Seconds since the last snap, for the camera flash. */
  flashAge: number;
  /** True once this round's score is on the score board. */
  recorded: boolean;
}

export function createState(): PhotoBoothState {
  return {
    phase: 'choosing',
    poster: null,
    marker: 0,
    direction: 1,
    shots: [],
    score: 0,
    flashAge: FLASH_TIME,
    recorded: false,
  };
}

/** Picks the poster at `index` (0 to 3) and starts the shots. Returns false if nothing changed. */
export function choosePoster(state: PhotoBoothState, index: number): boolean {
  const poster = POSTERS[index];
  if (state.phase !== 'choosing' || !poster) return false;
  state.poster = poster.id;
  state.phase = 'shooting';
  state.marker = 0;
  state.direction = 1;
  return true;
}

/** The index of the poster under a point on the wall, or -1 for none. */
export function posterAt(x: number, y: number): number {
  return POSTER_SLOTS.findIndex(
    (slot) => x >= slot.x && x <= slot.x + slot.width && y >= slot.y && y <= slot.y + slot.height,
  );
}

/** The flash zone's centre for the shot the player is taking now. */
export function flashZone(state: PhotoBoothState): number {
  return FLASH_ZONES[Math.min(state.shots.length, FLASH_ZONES.length - 1)];
}

/**
 * Points for a snap `distance` from the flash zone's centre: 100 inside the
 * zone, falling evenly to 0 at MISS_DISTANCE.
 */
export function scoreForShot(distance: number): number {
  const d = Math.abs(distance);
  if (d <= PERFECT_DISTANCE) return PERFECT_POINTS;
  if (d >= MISS_DISTANCE) return 0;
  const share = (MISS_DISTANCE - d) / (MISS_DISTANCE - PERFECT_DISTANCE);
  return Math.round(PERFECT_POINTS * share);
}

/** Takes a photo where the marker is now. Returns the shot's points, or null if no photo was taken. */
export function snap(state: PhotoBoothState): number | null {
  if (state.phase !== 'shooting') return null;
  const points = scoreForShot(state.marker - flashZone(state));
  state.shots.push(points);
  state.score += points;
  state.flashAge = 0;
  state.marker = 0;
  state.direction = 1;
  if (state.shots.length >= SHOTS_PER_ROUND) state.phase = 'over';
  return points;
}

/** Records the round's score once, when the round is over. Returns true if it recorded. */
export function finishRound(state: PhotoBoothState): boolean {
  if (state.phase !== 'over' || state.recorded) return false;
  recordScore(christmasPhotoBooth.id, state.score);
  state.recorded = true;
  return true;
}

/** Advances the game by `dt` seconds. The marker bounces between the frame's edges. */
export function step(state: PhotoBoothState, dt: number): void {
  state.flashAge = Math.min(state.flashAge + dt, FLASH_TIME);
  if (state.phase !== 'shooting') return;
  let marker = state.marker + state.direction * MARKER_SPEED * dt;
  while (marker > 1 || marker < 0) {
    if (marker > 1) {
      marker = 2 - marker;
      state.direction = -1;
    } else {
      marker = -marker;
      state.direction = 1;
    }
  }
  state.marker = marker;
}

function drawPosterArt(
  ctx: CanvasRenderingContext2D,
  poster: PosterId,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const { colors } = theme;
  const cx = x + width / 2;
  const cy = y + height * 0.42;
  const s = width / 160;

  ctx.fillStyle = colors.surface;
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = colors.accent;
  ctx.lineWidth = 4 * s;
  ctx.strokeRect(x, y, width, height);

  // A few snowflakes on every poster.
  ctx.fillStyle = colors.text;
  for (let i = 0; i < 9; i++) {
    const fx = x + ((i * 53) % 140) * s + 10 * s;
    const fy = y + ((i * 37) % 70) * s + 12 * s;
    ctx.beginPath();
    ctx.arc(fx, fy, 2 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  if (poster === 'elf') {
    // A tall striped elf hat with a bobble.
    ctx.fillStyle = colors.stripeA;
    ctx.beginPath();
    ctx.moveTo(cx - 40 * s, cy + 40 * s);
    ctx.lineTo(cx + 40 * s, cy + 40 * s);
    ctx.lineTo(cx + 20 * s, cy - 55 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = colors.accent;
    ctx.fillRect(cx - 32 * s, cy + 5 * s, 64 * s, 8 * s);
    ctx.fillRect(cx - 22 * s, cy - 25 * s, 44 * s, 7 * s);
    ctx.fillStyle = colors.stripeB;
    ctx.fillRect(cx - 46 * s, cy + 36 * s, 92 * s, 14 * s);
    ctx.beginPath();
    ctx.arc(cx + 20 * s, cy - 58 * s, 9 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (poster === 'home-alone') {
    // A house with every window lit.
    ctx.fillStyle = colors.wood;
    ctx.fillRect(cx - 45 * s, cy - 10 * s, 90 * s, 60 * s);
    ctx.fillStyle = colors.stripeA;
    ctx.beginPath();
    ctx.moveTo(cx - 55 * s, cy - 10 * s);
    ctx.lineTo(cx + 55 * s, cy - 10 * s);
    ctx.lineTo(cx, cy - 55 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = colors.accent;
    ctx.fillRect(cx - 35 * s, cy, 22 * s, 18 * s);
    ctx.fillRect(cx + 13 * s, cy, 22 * s, 18 * s);
    ctx.fillRect(cx - 9 * s, cy + 25 * s, 18 * s, 25 * s);
  } else if (poster === 'polar-express') {
    // A steam engine with its headlamp beam.
    ctx.fillStyle = colors.accent;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.moveTo(cx + 38 * s, cy + 5 * s);
    ctx.lineTo(x + width - 4 * s, cy - 25 * s);
    ctx.lineTo(x + width - 4 * s, cy + 35 * s);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.background;
    ctx.fillRect(cx - 50 * s, cy - 10 * s, 85 * s, 35 * s);
    ctx.fillRect(cx - 50 * s, cy - 35 * s, 30 * s, 25 * s);
    ctx.fillRect(cx + 5 * s, cy - 30 * s, 12 * s, 20 * s);
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.arc(cx + 38 * s, cy + 5 * s, 6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.muted;
    for (const wx of [-35, -5, 22]) {
      ctx.beginPath();
      ctx.arc(cx + wx * s, cy + 32 * s, 10 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = colors.text;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.arc(cx + 11 * s, cy - 42 * s, 9 * s, 0, Math.PI * 2);
    ctx.arc(cx + 22 * s, cy - 55 * s, 11 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else {
    // A ringing bell with a pair of wings.
    ctx.fillStyle = colors.text;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + side * 42 * s, cy - 5 * s, 30 * s, 13 * s, side * -0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.moveTo(cx - 30 * s, cy + 30 * s);
    ctx.quadraticCurveTo(cx - 25 * s, cy - 45 * s, cx, cy - 45 * s);
    ctx.quadraticCurveTo(cx + 25 * s, cy - 45 * s, cx + 30 * s, cy + 30 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = colors.wood;
    ctx.beginPath();
    ctx.arc(cx, cy + 34 * s, 7 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // The film's title along the bottom.
  ctx.fillStyle = colors.background;
  ctx.fillRect(x + 6 * s, y + height - 52 * s, width - 12 * s, 44 * s);
  ctx.fillStyle = colors.text;
  ctx.font = canvasFont(s > 1.4 ? 'body' : 'small', 'bold');
  ctx.textAlign = 'center';
  const title = POSTERS.find((p) => p.id === poster)?.title ?? '';
  ctx.fillText(title, cx, y + height - 25 * s);
}

function draw(ctx: CanvasRenderingContext2D, state: PhotoBoothState) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  if (state.phase === 'choosing') {
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('title', 'bold');
    ctx.textAlign = 'center';
    ctx.fillText('Pick a poster for your photo', WIDTH / 2, 100);
    POSTERS.forEach((poster, i) => {
      const slot = POSTER_SLOTS[i];
      drawPosterArt(ctx, poster.id, slot.x, slot.y, slot.width, slot.height);
      ctx.fillStyle = colors.muted;
      ctx.font = canvasFont('body', 'bold');
      ctx.fillText(`${i + 1}`, slot.x + slot.width / 2, slot.y + slot.height + 30);
    });
    ctx.fillStyle = colors.muted;
    ctx.font = canvasFont('body');
    ctx.fillText('Click a poster, or press 1 to 4', WIDTH / 2, HEIGHT - 30);
    return;
  }

  if (state.poster) {
    drawPosterArt(ctx, state.poster, FRAME.x, FRAME.y, FRAME.width, FRAME.height);
  }

  // Camera viewfinder corners around the poster.
  ctx.strokeStyle = colors.text;
  ctx.lineWidth = 4;
  const corner = 26;
  const left = FRAME.x - 16;
  const right = FRAME.x + FRAME.width + 16;
  const top = FRAME.y - 16;
  const bottom = FRAME.y + FRAME.height + 16;
  for (const [x, y, dx, dy] of [
    [left, top, 1, 1],
    [right, top, -1, 1],
    [left, bottom, 1, -1],
    [right, bottom, -1, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * corner, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * corner);
    ctx.stroke();
  }

  // The timing bar, its flash zone and the marker.
  ctx.fillStyle = colors.surface;
  ctx.fillRect(BAR.x, BAR.y, BAR.width, BAR.height);
  if (state.phase === 'shooting') {
    const zone = flashZone(state);
    ctx.fillStyle = colors.muted;
    const near = BAR.width * MISS_DISTANCE;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(BAR.x + BAR.width * zone - near, BAR.y, near * 2, BAR.height);
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.accent;
    const perfect = BAR.width * PERFECT_DISTANCE;
    ctx.fillRect(BAR.x + BAR.width * zone - perfect, BAR.y, perfect * 2, BAR.height);
    ctx.fillStyle = colors.danger;
    ctx.fillRect(BAR.x + BAR.width * state.marker - 3, BAR.y - 8, 6, BAR.height + 16);
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 12);
  ctx.textAlign = 'right';
  const shotNumber = Math.min(state.shots.length + 1, SHOTS_PER_ROUND);
  ctx.fillText(`Shot ${shotNumber}/${SHOTS_PER_ROUND}`, WIDTH - 16, HEIGHT - 12);
  ctx.textAlign = 'left';
  ctx.font = canvasFont('small');
  ctx.fillStyle = colors.muted;
  state.shots.forEach((points, i) => ctx.fillText(`Shot ${i + 1}: ${points}`, 16, 80 + i * 22));
  if (state.phase === 'shooting') {
    ctx.textAlign = 'right';
    ctx.fillText('Space or click to snap', WIDTH - 16, 80);
  }

  // The camera flash.
  if (state.flashAge < FLASH_TIME) {
    ctx.fillStyle = colors.text;
    ctx.globalAlpha = 1 - state.flashAge / FLASH_TIME;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
  }

  if (state.phase === 'over' && state.flashAge >= FLASH_TIME) {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`That's a wrap! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Press space or click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const christmasPhotoBooth: CarnivalGame = {
  id: 'christmas-photo-booth',
  name: 'Christmas Photo Booth',
  description: 'Pick a Christmas film poster and snap three photos right on the flash.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();

    const act = (posterIndex: number) => {
      if (state.phase === 'choosing') {
        choosePoster(state, posterIndex);
      } else if (state.phase === 'shooting') {
        snap(state);
      } else {
        state = createState();
      }
    };

    const onDown = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * WIDTH;
      const y = ((event.clientY - rect.top) / rect.height) * HEIGHT;
      act(posterAt(x, y));
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (state.phase === 'choosing') {
        const index = Number(event.key) - 1;
        if (Number.isInteger(index)) choosePoster(state, index);
      } else if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        act(-1);
      }
    };
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport the marker.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      finishRound(state);
      draw(ctx, state);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  },
};

export default christmasPhotoBooth;
