# Daddy Sheek Games

A little shelf of games. Open `index.html` in a web browser to pick one.
Nothing needs installing: every game is plain HTML and JavaScript, and all
the art and sound are made in code.

## Reef Hopper

Help the frog hop up the beach, past the dune buggies and lifeguards, then
ride the sharks across the water into the five tide pools along the reef.
Fill all five to clear a level. There are five levels, and then you win (it
is not endless):

1. Sunny Shallows: no biting sharks yet, just learn to ride them
2. Kelp Coast: a few sharks start to bite, and a lifeguard truck joins the buggies
3. Coral Cove: more biters
4. Sunset Swells
5. Moonlit Bay: night time, the buggies have their headlights on

- **Hop:** arrow keys or WASD. On a tablet or phone, swipe, or tap the side
  of the frog you want it to hop toward.
- **Beach (bottom half):** dodge the dune buggies, lifeguards and trucks.
- **Water (top half):** the frog can't swim out there. Ride the sharks (and
  the swim rings and surfboards). A shark with its **mouth shut** is safe to
  stand on. When it starts snapping its jaws, hop off: when its mouth is open
  it bites (CHOMP!). Nobody bites on level 1; from level 2 on, more sharks bite each level.
- **Seats:** the frog always lands on a seat. Big sharks have three (tail,
  body and head), so you can hop along them. Smaller sharks have one each,
  and when two swim together you can hop from one to the other. Each swim
  ring is a seat, and a surfboard has two. Hopping off the end is a splash.
- Don't ride off the edge of the screen, and watch the time bar.
- A gold starfish sometimes appears in a tide pool, worth 200 bonus points.
- You start with 5 frogs. You get one more for each level cleared, and one
  more for every 5,000 points (up to 9 frogs).
  If you run out, you can retry the level you were on.
- **M** sound on/off, **P** pause, **Esc** back to the title.

The high score is saved in the browser.

### Where things are

- `games/reef-hopper/js/sprites.js`: all the pixel art (the frog, the sharks
  and their open jaws, the floaties, the buggies, lifeguards and truck)
- `games/reef-hopper/js/game.js`: the levels (the `LEVELS` list at the top sets
  each lane's speed, what's in it, and which sharks bite), the rules and the screens
- `games/reef-hopper/js/audio.js`: sound effects and the music
- `reference/`: photos of the real frog plush the game frog is drawn from

## Build a Baby Daddy Sheek

A brick-building kit. Open the box, and the loose bricks spill into the tray.
The instruction book on the left shows each step: which bricks you need, and a
picture of how the shark looks when the step is done. The see-through glowing
bricks on the model show where the next pieces go.

- **Click a brick** in the tray. If the book needs it, it flies onto the shark
  and clicks into place. A wrong brick just wiggles.
- If nobody clicks for a few seconds, the right bricks start to bounce.
- **Spin the shark:** drag it, use the round arrow buttons, or the left and
  right arrow keys.
- **Space** shows which bricks to click, **M** turns the sound on and off.

8 steps, 31 bricks, and then the finished shark gets a party.

### Where things are

- `games/build-a-sheek/js/game.js`: the kit (the `STEPS` list at the top says
  where every brick goes), the book, the tray and the screens
- `games/build-a-sheek/js/bricks.js`: the little 3D brick drawer
- `games/build-a-sheek/js/sound.js`: clicks, page turns and the music

## Catch a Baby Daddy Sheek

A round pond full of sea critters (clownfish, crabs, a turtle, jellyfish, an
octopus, a pufferfish and starfish) and one shark. Tap or click the shark: it
flies up out of the pond, you get +1, and a new shark pops up somewhere else.
The shark gets a little faster with every catch. Tapping a critter just makes
it jump.

You have 20 seconds. Then the game asks for your name:

- **Isaac** (any capitals, like ISAAC or isaac) keeps every sheek he caught,
  and his best score is saved.
- **Anyone else** gets none, because they're not Isaac.

**Enter** or **Space** starts and restarts, **M** turns the sound on and off.

### Where things are

- `games/catch-a-sheek/js/game.js`: the rules, the timer (`GAME_TIME`), the
  name check and the screens
- `games/catch-a-sheek/js/critters.js`: how the shark and every critter are drawn
- `games/catch-a-sheek/js/sound.js`: sounds and the music
