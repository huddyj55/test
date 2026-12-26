# The Understudy

An original VR horror game that runs in the browser. You are trapped under the abandoned Vesper Toy Works. The lift needs four voice cylinders, and each one belongs to a member of the Halfpenny Band. Take a voice, and its owner climbs down off the stage to get it back. No install and no build step.

## Play in a headset

VR only works from an `https` page, so host the files first. With GitHub Pages:

1. In this repository, open **Settings → Pages**.
2. Under **Branch**, choose `main` and `/ (root)`, then **Save**.
3. After a minute or two, open the address it shows in your headset's own browser.
4. Press **Enter VR**.

## The band

| | Rule |
|---|---|
| Colonel Brack (walrus) | Blind. Hunts by sound. Walk or crouch. |
| Tansy Crook (goat) | Only moves when you look away. |
| Miss Flicker (moth) | Comes to light. Cover your lantern. |
| Barrow (badger) | Follows your trail and checks wardrobes. |
| The Understudy | Taught them everything. Copies you. |

## Controls

Rest your eyes (or your hand, in VR) on something you can use and its control appears. On a keyboard, hold Tab to see your goal.

| | Move | Look | Use / hide | Flash | Wind lantern | Cover lantern | Crouch |
|---|---|---|---|---|---|---|---|
| VR | Left stick (click to run) | Head, right stick turns | Grip | Right trigger | Hold left trigger and shake | X | A, or really crouch |
| Keyboard | WASD (Shift to run) | Mouse | E | F or click | R | Q | C |
| Phone | Left thumb | Right thumb | Use | Flash | Wind | Cover | Crouch |

In a wardrobe, keep your head and hands still.

Contains sudden loud scares and flickering light. The menu has a **Comfort** section that reduces flicker.

## Files

- `index.html`: page, menu and on-screen display
- `main.js`: game flow, controls, puzzles, scares
- `sculpt.js`: sculpts the band's heads and suits in code
- `mascots.js`: the four mascots, how they move and what each one senses
- `monster.js`: the Understudy, and the hunting brain they all share
- `world.js`: map, props, room lighting, path finding
- `gfx.js`: textures, shader, shadow
- `audio.js`: every sound, made in code
- `vendor/`: three.js 0.180 (MIT licence)
