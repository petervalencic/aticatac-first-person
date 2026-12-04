# Atic Atac 3D - first person fan remake

An unofficial, non-commercial **first-person 3D replica of Atic Atac**, the 1983 ZX Spectrum classic. It runs in any modern browser with no install and no internet connection.

> **Copyright notice.** *Atic Atac* is &copy; 1983 Ashby Computers and Graphics Ltd. (originally published as Ultimate Play The Game) and remains protected by copyright. This project is a fan-made tribute. It is **not affiliated with, authorised by or endorsed by** the original authors or any rights holder. This version was **created with AI by Peter Valencic**.

![Atic Atac 3D intro](screenshots/atata.jpg)

![Title screen](screenshots/3d-title.png)

## The game

You are trapped in a castle of about 150 rooms. Pick one of three characters, find the **three pieces of the ACG key**, and escape through the ACG door. Along the way:

- Eat food to keep your energy up. Your energy is the roast chicken at the bottom left, and it drains with time.
- Find the red, green, cyan and yellow keys to open the matching locked doors.
- Use secret passages hidden behind clocks, bookcases and barrels, and watch out for trapdoors.
- Fight or avoid spiders, bats, witches, monks, ghouls and the five roaming bosses (mummy, Dracula, devil, Frankenstein and the hunchback).
- Carry up to three items. Some monsters are scared of certain items (for example Dracula and the crucifix).

| | |
|---|---|
| ![Locked door](screenshots/3d-door.png) | ![Voxel monsters](screenshots/3d-monsters.png) |
| ![Items on the floor](screenshots/3d-items.png) | ![Skeleton on the wall](screenshots/3d-wall-skeleton.png) |

## How to play

Open `index.html` in a browser (Chrome, Edge, Firefox). To play it online, publish the folder with GitHub Pages.

| Key | Action |
|---|---|
| Up / Down | Walk forward / back |
| Left / Right | Turn |
| A / D | Strafe |
| Mouse | Look around (click the game to capture the mouse, Esc to release) |
| Space (or left mouse button) | Fire your weapon |
| X | Pick up / drop an item |
| P | Pause |
| M | Mute |
| 1 / 2 / 3, Enter | Choose Knight / Wizard / Serf on the title screen |

Weapons: the Knight throws a sword, the Wizard throws fireballs, and the Serf throws an axe.

## What is original and what is new

**Taken from the original game** (read from its Z80 disassembly):

- the room layout: about 150 rooms with their shapes, colours, door links and contents
- every sprite (characters, monsters, items, doors, decor), reused with its original pixel art
- the position of items, keys and food, and the door and monster rules
- the sound effects, rebuilt from the original `beep` routines so they are made the same way as on the ZX Spectrum beeper

**New in this version:**

- first-person 3D rooms (Three.js) with torch lighting, mist and smoke
- voxel 3D models: every sprite pixel becomes a cube, so monsters, bosses, items, wall decor and your weapons are chunky 3D figures
- more colours than the Spectrum's attribute limit allowed, shaded characters, outlines and glowing keys
- hop, squash and flap animation for monsters, and a mini-map

## Files

| File | Purpose |
|---|---|
| `index.html` | The page, HUD and menu |
| `game3d.js` | The game: rooms, logic, rendering |
| `data.js` | Sprites, rooms and tables extracted from the original disassembly |
| `zxsound.js` | ZX Spectrum beeper sound effects |
| `three.min.js` | Three.js r149 (3D engine) |
| `screenshots/` | The pictures in this file |

## Credits and licences

- **Atic Atac** &copy; 1983 Ashby Computers and Graphics Ltd. All rights in the original game, its graphics, characters, music and sound belong to their owners. They are used here only as part of a non-commercial fan tribute.
- **Disassembly of the original Z80 code** by *obo*, as published in the public repository [mrcook/zx-spectrum-games](https://github.com/mrcook/zx-spectrum-games/blob/master/atic-atac/original/aticatac.asm). The sprite and room data in `data.js` was extracted from it. Its licence terms are those of that repository and of the original rights holders. This project does not claim to own any of that material.
- **Three.js** &copy; 2010-2023 Three.js authors, [MIT License](https://github.com/mrdoob/three.js/blob/dev/LICENSE).
- **This remake** (the 3D engine code, voxel conversion, lighting, effects and user interface) was **created with AI by Peter Valencic**.
- ZX Spectrum is a trademark of its respective owner. All other names are the property of their owners.

## Disclaimer

This is a hobby project made for fun and preservation. It is provided "as is", without warranty of any kind. It is free and **must not be sold**. If you are a rights holder and want this project changed or removed, please open an issue in this repository and it will be taken down promptly.
