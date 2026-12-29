# Scribble opera

Draw anything. It grows eyes and legs, walks on stage and sings.

Open `index.html` in a browser. There is nothing to install or build.

| File | What it does |
| --- | --- |
| `js/voice.js` | The singing: a small vocal synth in Web Audio |
| `js/music.js` | The songs, and who sings which part |
| `js/doodles.js` | Reads a drawing: body, face, feet, voice, name |
| `js/stage.js` | Paints the theatre, scenery, singers and audience |
| `js/main.js` | Buttons, drawing paper, dragging, saving |

To add a song, add an entry to `PIECES` in `js/music.js` and a matching scene to `SCENES` in `js/stage.js`.
The cast is saved in the browser with `localStorage`.
