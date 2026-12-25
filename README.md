# The Understudy

An original VR horror game that runs in the browser. You are trapped under an abandoned puppet works, and something down there learns by watching you. No install and no build step.

## Play in a headset

VR only works from an `https` page, so host the files first. With GitHub Pages:

1. In this repository, open **Settings → Pages**.
2. Under **Branch**, choose `main` and `/ (root)`, then **Save**.
3. After a minute or two, open the address it shows in your headset's own browser.
4. Press **Enter VR**.

## Controls

| | Move | Look | Use / hide | Flash | Wind lantern | Crouch |
|---|---|---|---|---|---|---|
| VR | Left stick (click to run) | Head, right stick turns | Grip | Right trigger | Hold left trigger and shake | A, or really crouch |
| Keyboard | WASD (Shift to run) | Mouse | E | F or click | R | C |
| Phone | Left thumb | Right thumb | Use | Flash | Wind | Crouch |

In a wardrobe, keep your head and hands still.

Contains sudden loud scares and flickering light. The menu has a **Comfort** section that reduces flicker.

## Files

- `index.html`: page, menu and on-screen display
- `main.js`: game flow, controls, puzzles, scares
- `monster.js`: the creature's model, animation and hunting
- `world.js`: map, props, room lighting, path finding
- `gfx.js`: textures, shader, shadow
- `audio.js`: every sound, made in code
- `vendor/`: three.js 0.180 (MIT licence)
