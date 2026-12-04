# The Unconference

A crowd of people is hopping up and down, full of ideas. Every so often one of
them jumps much higher than the rest: catch them at the top.

## How to play

- The crowd stands in three rows, each person hopping at their own height and speed.
- Every 0.9 seconds someone starts a big jump, with their arms up. It lasts 1.4
  seconds and goes far higher than any ordinary hop.
- While a big jumper is near the top of the jump, a gold ring shows around them.
  Click them then.
- A round lasts 30 seconds. Click on the game over screen to play another round.

## Scoring

| Click                                               | Points    |
| --------------------------------------------------- | --------- |
| A person at the top of a big jump (inside the ring) | +10       |
| Any other person                                    | -1        |
| Empty floor                                         | no change |

The score never goes below zero. A big jumper you catch drops back to hopping,
so each big jump scores once. Your final score is saved to the carnival's score
board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `heightAt`, `isAtTop`, `isHit`,
  `characterAt`, `startBigJump`, `click`, `step`, `finishRound`) and the
  `unconference` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
