import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const ROUND_SECONDS = 30;
/** How long a big jump lasts, from leaving the ground to landing. */
export const BIG_JUMP_SECONDS = 1.4;
/** How high a big jump goes, in pixels. Ordinary hops stay well below this. */
export const BIG_JUMP_HEIGHT = 130;
/** A new big jump starts this often. */
export const BIG_JUMP_EVERY = 0.9;
/** A big jump counts as "at the top" while it is above this share of its peak. */
export const TOP_SHARE = 0.7;
export const BIG_JUMP_POINTS = 10;
export const MISS_PENALTY = 1;

/** The size of a character's hit box, standing on the ground. */
export const BODY_WIDTH = 32;
export const BODY_HEIGHT = 64;

const ROWS = [
  { ground: 240, count: 8, offset: 0 },
  { ground: 345, count: 8, offset: 0.5 },
  { ground: 450, count: 8, offset: 0 },
];

/** The crowd's body colours, all from the theme. */
const CROWD_COLOURS = [
  theme.colors.stripeA,
  theme.colors.water,
  theme.colors.muted,
  theme.colors.danger,
  theme.colors.wood,
] as const;

export interface Character {
  x: number;
  /** Where the character's feet touch the ground. */
  ground: number;
  /** Height of an ordinary hop, in pixels. */
  hop: number;
  /** Seconds per ordinary hop. */
  period: number;
  /** Seconds into its hop cycle at time 0, so the crowd doesn't move in step. */
  offset: number;
  /** When its current big jump started, or null while it only hops. */
  bigJumpStart: number | null;
  /** Which theme colour its body uses. */
  colour: number;
}

export interface UnconferenceState {
  characters: Character[];
  time: number;
  /** When the next big jump starts. */
  nextBigJump: number;
  score: number;
  phase: 'playing' | 'over';
  /** True once the round's score has gone to the score board. */
  recorded: boolean;
}

export type Random = () => number;

export function createState(random: Random = Math.random): UnconferenceState {
  const characters = ROWS.flatMap((row, r) => {
    const spacing = WIDTH / row.count;
    return Array.from({ length: row.count }, (_, i) => ({
      x: spacing * (i + 0.5 + row.offset / 2),
      ground: row.ground,
      hop: 8 + random() * 30,
      period: 0.45 + random() * 0.5,
      offset: random(),
      bigJumpStart: null,
      colour: (r * 3 + i) % CROWD_COLOURS.length,
    }));
  });
  return {
    characters,
    time: 0,
    nextBigJump: BIG_JUMP_EVERY,
    score: 0,
    phase: 'playing',
    recorded: false,
  };
}

/** Where a big jump is, from 0 (just started) to 1 (landed), or null if there is none. */
export function bigJumpProgress(character: Character, time: number): number | null {
  if (character.bigJumpStart === null) return null;
  const progress = (time - character.bigJumpStart) / BIG_JUMP_SECONDS;
  return progress >= 0 && progress < 1 ? progress : null;
}

/** How far above the ground a character's feet are at `time`, in pixels. */
export function heightAt(character: Character, time: number): number {
  const progress = bigJumpProgress(character, time);
  if (progress !== null) return BIG_JUMP_HEIGHT * Math.sin(Math.PI * progress);
  const cycle = (time / character.period + character.offset) % 1;
  return character.hop * Math.sin(Math.PI * cycle);
}

/** True while the character is near the top of a big jump: the moment to click it. */
export function isAtTop(character: Character, time: number): boolean {
  return (
    bigJumpProgress(character, time) !== null &&
    heightAt(character, time) >= BIG_JUMP_HEIGHT * TOP_SHARE
  );
}

/** True when the point is inside the character's body where it is at `time`. */
export function isHit(character: Character, x: number, y: number, time: number): boolean {
  const feet = character.ground - heightAt(character, time);
  return Math.abs(x - character.x) <= BODY_WIDTH / 2 && y <= feet && y >= feet - BODY_HEIGHT;
}

/** The character under the point, front row first, or undefined if the click missed them all. */
export function characterAt(state: UnconferenceState, x: number, y: number): Character | undefined {
  const front = [...state.characters].sort((a, b) => b.ground - a.ground);
  return front.find((c) => isHit(c, x, y, state.time));
}

/** Starts a big jump on a character that isn't already in one. */
export function startBigJump(state: UnconferenceState, random: Random = Math.random): void {
  const ready = state.characters.filter((c) => bigJumpProgress(c, state.time) === null);
  if (ready.length === 0) return;
  const chosen = ready[Math.floor(random() * ready.length) % ready.length];
  chosen.bigJumpStart = state.time;
}

/**
 * Handles a click. A character at the top of a big jump scores and drops back
 * to hopping; any other character costs a point. Clicking the floor does nothing.
 * Returns the points the click changed the score by.
 */
export function click(state: UnconferenceState, x: number, y: number): number {
  if (state.phase !== 'playing') return 0;
  const character = characterAt(state, x, y);
  if (!character) return 0;
  if (isAtTop(character, state.time)) {
    character.bigJumpStart = null;
    state.score += BIG_JUMP_POINTS;
    return BIG_JUMP_POINTS;
  }
  const lost = Math.min(MISS_PENALTY, state.score);
  state.score -= lost;
  return lost === 0 ? 0 : -lost;
}

/** Advances the game by `dt` seconds. */
export function step(state: UnconferenceState, dt: number, random: Random = Math.random): void {
  if (state.phase !== 'playing') return;
  state.time = Math.min(state.time + dt, ROUND_SECONDS);
  while (state.time >= state.nextBigJump) {
    startBigJump(state, random);
    state.nextBigJump += BIG_JUMP_EVERY;
  }
  if (state.time >= ROUND_SECONDS) state.phase = 'over';
}

/** Records the round's score once, when the round is over. Returns true if it recorded. */
export function finishRound(state: UnconferenceState): boolean {
  if (state.phase !== 'over' || state.recorded) return false;
  recordScore(unconference.id, state.score);
  state.recorded = true;
  return true;
}

export function timeLeft(state: UnconferenceState): number {
  return Math.max(0, Math.ceil(ROUND_SECONDS - state.time));
}

function drawCharacter(ctx: CanvasRenderingContext2D, character: Character, time: number) {
  const { colors } = theme;
  const feet = character.ground - heightAt(character, time);
  const { x } = character;

  // Shadow on the ground, smaller the higher the jump.
  const lift = Math.min(1, (character.ground - feet) / BIG_JUMP_HEIGHT);
  ctx.fillStyle = colors.surface;
  ctx.beginPath();
  ctx.ellipse(x, character.ground, 14 * (1 - lift * 0.6), 4, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isAtTop(character, time)) {
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, feet - BODY_HEIGHT / 2, BODY_HEIGHT / 2 + 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Arms go up during a big jump.
  const arms = bigJumpProgress(character, time) !== null ? -22 : -6;
  ctx.strokeStyle = colors.text;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 12, feet - 34);
  ctx.lineTo(x - 20, feet - 34 + arms);
  ctx.moveTo(x + 12, feet - 34);
  ctx.lineTo(x + 20, feet - 34 + arms);
  ctx.stroke();

  // Blob body and head.
  ctx.fillStyle = CROWD_COLOURS[character.colour];
  ctx.beginPath();
  ctx.ellipse(x, feet - 20, BODY_WIDTH / 2 - 2, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.stripeB;
  ctx.beginPath();
  ctx.arc(x, feet - 50, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.background;
  ctx.beginPath();
  ctx.arc(x - 4, feet - 52, 2, 0, Math.PI * 2);
  ctx.arc(x + 4, feet - 52, 2, 0, Math.PI * 2);
  ctx.fill();
}

function draw(ctx: CanvasRenderingContext2D, state: UnconferenceState) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  for (const row of ROWS) {
    ctx.fillStyle = colors.wood;
    ctx.fillRect(0, row.ground + 4, WIDTH, 4);
  }

  // Back row first, so the front row stands in front.
  const backToFront = [...state.characters].sort((a, b) => a.ground - b.ground);
  for (const character of backToFront) drawCharacter(ctx, character, state.time);

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 16);
  ctx.textAlign = 'right';
  ctx.fillText(`Time ${timeLeft(state)}s`, WIDTH - 16, HEIGHT - 16);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Time's up! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const unconference: CarnivalGame = {
  id: 'unconference',
  name: 'The Unconference',
  description: 'Catch the big ideas: click whoever jumps highest at the top of their leap.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();

    const onDown = (event: PointerEvent) => {
      if (state.phase === 'over') {
        state = createState();
        return;
      }
      const rect = canvas.getBoundingClientRect();
      click(
        state,
        ((event.clientX - rect.left) / rect.width) * WIDTH,
        ((event.clientY - rect.top) / rect.height) * HEIGHT,
      );
    };
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't skip the round.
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
    };
  },
};

export default unconference;
