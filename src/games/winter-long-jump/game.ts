import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

/** Metres from the start of the runway to the takeoff line. */
export const TAKEOFF_LINE = 40;
/** Speed, in metres per second, one stride with the other foot adds. */
export const STRIDE_BOOST = 0.9;
/** The fastest the jumper can run, in metres per second. */
export const MAX_SPEED = 11;
/** Speed lost every second the jumper isn't striding, in metres per second. */
export const DRAG = 1.5;
/** The angle the jumper leaves the takeoff line at. */
export const TAKEOFF_ANGLE = (20 * Math.PI) / 180;
const GRAVITY = 9.81;
/** Seconds the jump takes on screen before the round ends. */
export const FLIGHT_TIME = 1;

export type Foot = 'left' | 'right';

export interface WinterLongJumpState {
  /** Metres from the start of the runway. */
  position: number;
  /** Metres per second. */
  speed: number;
  /** The foot of the last stride, or null before the first. */
  lastFoot: Foot | null;
  /** Where the jumper took off, in metres from the start of the runway. */
  takeoff: number | null;
  /** The jump's measured distance in metres, 0 for a foul. */
  distance: number;
  foul: boolean;
  /** 0 at takeoff, 1 on landing. */
  flight: number;
  phase: 'running' | 'flying' | 'over';
}

export function createState(): WinterLongJumpState {
  return {
    position: 0,
    speed: 0,
    lastFoot: null,
    takeoff: null,
    distance: 0,
    foul: false,
    flight: 0,
    phase: 'running',
  };
}

/**
 * One stride. Alternating feet builds speed; the same foot twice in a row
 * adds nothing. Returns true if the stride added speed.
 */
export function stride(state: WinterLongJumpState, foot: Foot): boolean {
  if (state.phase !== 'running' || foot === state.lastFoot) return false;
  state.lastFoot = foot;
  state.speed = Math.min(state.speed + STRIDE_BOOST, MAX_SPEED);
  return true;
}

/** How far a jump at this takeoff speed carries, in metres. */
export function jumpLength(speed: number): number {
  return (speed * speed * Math.sin(2 * TAKEOFF_ANGLE)) / GRAVITY;
}

/**
 * The jump's distance, measured from the takeoff line as in a real long
 * jump, so taking off early loses distance. Returns null for a foul: taking
 * off past the line.
 */
export function measureJump(takeoff: number, speed: number): number | null {
  if (takeoff > TAKEOFF_LINE) return null;
  return Math.max(jumpLength(speed) - (TAKEOFF_LINE - takeoff), 0);
}

/** Takes off from where the jumper is. Returns false if the jumper isn't running. */
export function jump(state: WinterLongJumpState): boolean {
  if (state.phase !== 'running') return false;
  const distance = measureJump(state.position, state.speed);
  state.takeoff = state.position;
  state.foul = distance === null;
  state.distance = distance ?? 0;
  state.flight = 0;
  state.phase = 'flying';
  return true;
}

/** The round's score: the distance in whole centimetres, or 0 for a foul. */
export function score(state: WinterLongJumpState): number {
  return state.foul ? 0 : Math.round(state.distance * 100);
}

/** Advances the game by `dt` seconds. */
export function step(state: WinterLongJumpState, dt: number): void {
  if (state.phase === 'running') {
    state.speed = Math.max(state.speed - DRAG * dt, 0);
    state.position += state.speed * dt;
    // Running well past the line without jumping is a foul too.
    if (state.position > TAKEOFF_LINE + 1) {
      state.takeoff = null;
      state.foul = true;
      state.distance = 0;
      state.phase = 'over';
    }
  } else if (state.phase === 'flying') {
    state.flight = Math.min(state.flight + dt / FLIGHT_TIME, 1);
    if (state.flight === 1) state.phase = 'over';
  }
}

/** Pixels per metre, so the runway and the landing area fit the canvas. */
const SCALE = 15;
const RUNWAY_LEFT = 40;
const GROUND_Y = HEIGHT - 120;
const toX = (metres: number) => RUNWAY_LEFT + metres * SCALE;

function drawJumper(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = theme.colors.danger;
  ctx.fillRect(x - 6, y - 34, 12, 22);
  ctx.fillStyle = theme.colors.text;
  ctx.beginPath();
  ctx.arc(x, y - 42, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = theme.colors.surface;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 3, y - 12);
  ctx.lineTo(x - 6, y);
  ctx.moveTo(x + 3, y - 12);
  ctx.lineTo(x + 6, y);
  ctx.stroke();
}

function draw(ctx: CanvasRenderingContext2D, state: WinterLongJumpState) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Snow falling in a fixed pattern.
  ctx.fillStyle = colors.muted;
  for (let i = 0; i < 40; i++) {
    ctx.beginPath();
    ctx.arc((i * 137) % WIDTH, (i * 71) % GROUND_Y, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Snowy ground, the icy runway and the takeoff board.
  ctx.fillStyle = colors.text;
  ctx.fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y);
  ctx.fillStyle = colors.water;
  ctx.fillRect(RUNWAY_LEFT, GROUND_Y, TAKEOFF_LINE * SCALE, 8);
  ctx.fillStyle = colors.wood;
  ctx.fillRect(toX(TAKEOFF_LINE) - 12, GROUND_Y, 12, 8);
  ctx.fillStyle = colors.accent;
  ctx.fillRect(toX(TAKEOFF_LINE), GROUND_Y - 4, 3, 16);

  // Distance marks in the landing area.
  ctx.fillStyle = colors.surface;
  ctx.font = canvasFont('small');
  ctx.textAlign = 'center';
  for (let metres = 2; toX(TAKEOFF_LINE + metres) < WIDTH; metres += 2) {
    const x = toX(TAKEOFF_LINE + metres);
    ctx.fillRect(x - 1, GROUND_Y, 2, 10);
    ctx.fillText(`${metres} m`, x, GROUND_Y + 28);
  }

  // The jumper, running or in the air.
  if (state.phase === 'flying' || (state.phase === 'over' && state.takeoff !== null)) {
    const from = state.takeoff ?? state.position;
    const carried = state.foul ? jumpLength(state.speed) : state.distance;
    const to = state.foul ? from + carried : TAKEOFF_LINE + carried;
    const x = toX(from + (to - from) * state.flight);
    const height = Math.sin(state.flight * Math.PI) * Math.max(carried, 1) * 8;
    drawJumper(ctx, x, GROUND_Y - height);
  } else {
    drawJumper(ctx, toX(state.position), GROUND_Y);
  }

  // Speed meter.
  const meterWidth = 200;
  ctx.fillStyle = colors.surface;
  ctx.fillRect(16, 16, meterWidth, 16);
  ctx.fillStyle = colors.accent;
  ctx.fillRect(16, 16, (meterWidth * state.speed) / MAX_SPEED, 16);
  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('small');
  ctx.textAlign = 'left';
  ctx.fillText(`Speed ${state.speed.toFixed(1)} m/s`, 16, 52);

  ctx.fillStyle = colors.background;
  ctx.font = canvasFont('body');
  ctx.textAlign = 'center';
  ctx.fillText('Alternate ← and → to run, Space to jump before the line', WIDTH / 2, HEIGHT - 24);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.font = canvasFont('title', 'bold');
    if (state.foul) {
      ctx.fillStyle = colors.danger;
      ctx.fillText('Foul! No score', WIDTH / 2, HEIGHT / 2);
    } else {
      ctx.fillStyle = colors.accent;
      ctx.fillText(
        `${state.distance.toFixed(2)} m: you scored ${score(state)}`,
        WIDTH / 2,
        HEIGHT / 2,
      );
    }
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Press Space or click to jump again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const winterLongJump: CarnivalGame = {
  id: 'winter-long-jump',
  name: 'Winter Long Jump',
  description: 'Sprint down the icy runway and leap before the line. Faster runs jump further.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;

    const restart = () => {
      state = createState();
      scoreRecorded = false;
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') stride(state, 'left');
      else if (event.key === 'ArrowRight') stride(state, 'right');
      else if (event.key === ' ') {
        if (state.phase === 'over') restart();
        else jump(state);
      } else return;
      // Keep the arrows and Space from scrolling the page.
      event.preventDefault();
    };
    const onDown = () => {
      if (state.phase === 'over') restart();
    };
    window.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(winterLongJump.id, score(state));
        scoreRecorded = true;
      }
      draw(ctx, state);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKey);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default winterLongJump;
