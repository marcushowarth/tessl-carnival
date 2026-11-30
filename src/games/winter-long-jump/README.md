# Winter Long Jump

Sprint down the icy runway and leap into the snow before the takeoff line.

## How to play

- Press ← and → in turn to run. Each stride with the other foot adds speed;
  pressing the same arrow twice in a row adds nothing. Stop striding and the
  jumper slows down.
- Press Space to jump. The yellow line at the end of the runway is the takeoff
  line: jump before it.
- The round ends when the jumper lands, or runs more than a metre past the line
  without jumping.
- Press Space or click on the game over screen to jump again.

## Scoring

The jump carries further the faster the jumper is running at takeoff, up to
about 7.9 m at top speed (11 m/s). As in a real long jump, the distance is
measured from the takeoff line, so taking off early loses the gap between the
jumper and the line.

Your score is the distance in whole centimetres: a 6.54 m jump scores 654.
A foul scores 0: jumping past the line, or running past it without jumping.
Your score is saved to the carnival's score board once, when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `stride`, `jump`, `step`,
  `jumpLength`, `measureJump`, `score`) and the `winterLongJump` entry, the
  default export the midway finds.
- `game.test.ts`: tests for the run-up, fouls, distance and the round.
