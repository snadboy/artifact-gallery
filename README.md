# Artifact gallery

A static site of interactive pages, with a front page that lists them. GitHub Pages serves the `main` branch as it is, so a push to `main` goes live.

Live site: https://snadboy.github.io/artifact-gallery/

## Layout

- `index.html`, `gallery.css`, `gallery.js`: the front page. The cards in `index.html` are generated, so don't edit them by hand.
- `<slug>/`: one artifact, complete in itself: its page and files, `gallery.json` (title, summary, topics, date added) and the pictures `thumb-light.webp` and `thumb-dark.webp`.
- `tools/gallery.py`: adds artifacts and rebuilds the front page. Standard library only.
- `tools/thumbs.py`: takes the two pictures. Needs `pip install playwright pillow` and an installed Chrome or Edge.

## Add an artifact

1. `python tools/gallery.py add PATH --slug my-thing --title "..." --summary "..." --topics "Topic"`. PATH is a folder with an `index.html`, or one `.html` file. This also adds the link back to the gallery.
2. `python tools/thumbs.py my-thing --selector "#stage"`, then look at both pictures. `--hide` leaves parts out, and `--run` runs JavaScript first, for example to pause at a good moment.
3. `python tools/gallery.py build`, then `python tools/gallery.py check`.
4. Look at the front page and the artifact with `python -m http.server`, in light and dark and at phone width.
5. Commit and push to `main`.

To update an artifact, run step 1 again with the same slug. It keeps the date added. To remove one, delete its folder and run `build`.

## Rules for an artifact

- Local files are linked by relative path. The site lives under `/artifact-gallery/`, so a path that starts with `/` breaks.
- Nothing may depend on claude.ai: no connectors, saved data or other `window.claude` features.
- Save a theme choice in `localStorage` under `theme`, as `system`, `light` or `dark`. The whole site shares it.
- The repository is public. Leave out private data, names and keys, in comments and data files too.
- Keep license notices, such as the one at the top of `iso-kit.js`.
