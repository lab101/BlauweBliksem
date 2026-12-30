# Blauwe Bliksem Race Game

Race through a 3D New York or over a desert circuit, in the browser.

**Play it: https://lab101.github.io/BlauweBliksem/** (in a browser with WebGPU, such as a recent Chrome or Edge)

The city is based on [Slop New York](https://github.com/mrdoob/slop-newyork) by [mrdoob](https://github.com/mrdoob), and the 3D engine on the WebGPU engine of [Kris Temmerman](https://github.com/neuroprod). Other credits: [CREDITS.md](CREDITS.md).

## Run it

```
npm install
npm start            # http://localhost:5220
npm test
npm run build:engine # after a change in engine/
npm run bake         # after a change in js/: works out the light and shadows ahead
npm run site         # after a bake: the game as plain files in docs/
```

`docs/` is the ready-built game: put it on any web host. A Thrustmaster steering wheel only works with `npm start`.

## Where things are

- `js/`: the game. The files of the desert circuit start with `track-`.
- `engine/`: the renderer, built into `vendor/engine/`.
- `baked/`: light and shadows worked out ahead, not in git.
