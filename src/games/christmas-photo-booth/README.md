# Christmas Photo Booth

Pick a Christmas film poster and take three photos in front of it, each one
snapped right on the flash.

## How to play

- Pick one of the four posters on the wall: Elf, Home Alone, The Polar Express
  or It's a Wonderful Life. Click it, or press 1 to 4.
- A round is three shots. For each shot a red timing marker bounces across the
  bar under the camera. Press space (or Enter, or click) to snap when the marker
  is on the yellow flash zone.
- The flash zone moves for each shot: the middle of the bar, then left of
  centre, then right of centre.
- After the third shot, press space or click to pick a poster and play again.

The posters are original drawings made on the canvas, each with the film's title.

## Scoring

Each shot scores by how close the marker is to the centre of the flash zone,
measured as a share of the bar's width:

| Distance from the centre | Points                     |
| ------------------------ | -------------------------- |
| 0.03 or less (in zone)   | 100                        |
| Between 0.03 and 0.3     | Falls evenly from 100 to 0 |
| 0.3 or more              | 0                          |

A round's score is the sum of its three shots, so the best is 300. It is saved
to the carnival's score board once, when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `choosePoster`, `posterAt`, `step`,
  `snap`, `scoreForShot`, `finishRound`) and the `christmasPhotoBooth` entry,
  the default export the midway finds.
- `game.test.ts`: tests for the game logic.
