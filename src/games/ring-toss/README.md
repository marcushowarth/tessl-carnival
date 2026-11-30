# Ring Toss

Land rings over the necks of the bottles at the back of the booth.

## How to play

- Move the mouse left and right to aim. The dashed line and circle show where
  the ring will land.
- The power meter on the right swings up and down. More power throws the ring
  further back, so watch the circle and click when it sits on a bottle neck.
- You have 8 rings, thrown one at a time. The round ends when the last ring has
  landed.
- Click again on the game over screen to play another round.

## Scoring

A ring that lands within 14 px of a bottle's neck drops over it and scores.
Bottles further back score more:

| Row    | Points |
| ------ | ------ |
| Back   | 30     |
| Middle | 20     |
| Front  | 10     |

A bottle that already has a ring takes no more, so a second ring on it scores
nothing. Your final score is saved to the carnival's score board when the round
ends.

## Files

- `game.ts`: the game logic (`createState`, `toss`, `step`, `power`, `landingY`,
  `bottleAt`) and the `ringToss` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
