import { ENGINES, renderEngine } from './engine-loops.js';
import { renderSong } from './street-song.js';

// Works out sounds beside the game: the loops of one engine after the other, or a song
onmessage = ({ data: { rate, kinds = [], song } }) => {
  if (song) {
    const samples = renderSong(rate, song);
    postMessage({ song: samples }, [samples.buffer]);
  }
  for (const kind of kinds) {
    const engine = ENGINES[kind], loops = engine.revs.map((rpm) => renderEngine(rate, engine, rpm));
    postMessage({ kind, loops }, loops.map((loop) => loop.buffer));
  }
};
