# Helping with Supreme Image Editor

Everyone is welcome: bug reports, ideas, fixes, new features and translations of the help.

This project is vibe-coded: the code was written by Claude, an AI, and directed by a human. You may write your changes by hand or with an AI. If an AI wrote them, please say so in the pull request, and try them out yourself before you send them.

## Found a bug?

Open an issue and tell us

1. what you did, step by step,
2. what happened, and what you expected instead,
3. which browser and which computer you use.

A screenshot or the picture you were working on helps a lot. Please leave out pictures of people who haven't agreed to that.

## Changing the code

1. Fork the repository and start the editor on your computer: `python3 -m http.server 8000` in this folder (on Windows `py -m http.server 8000`), then open <http://localhost:8000>.
2. Change the files in `src` and reload the page. There is no build step.
3. Try your change with a small and with a very large picture, and use Undo after it.
4. Open a pull request that says what is different now.

The files are plain JavaScript without a framework. Each file puts one object on `window`, and `index.html` loads them one after the other. The table in the [README](README.md#how-the-code-is-laid-out) says what is where.

### Add your plugin for everyone

How plugins are written is explained in **[How to make a plugin](https://manban858-ops.github.io/supreme-image-editor/how-to-make-plugins.html)**. To get yours into **Plugins › Browse Plugins…**:

1. Fill in `plugin({ name, version, author, about, icon })` at the top. The author is you.
2. Put the file into `src/plugins`. Its name says what it does, in small letters: `photo-frames.js`.
3. Run `python3 tools/plugin-catalog.py your-plugin`. It makes the small picture and writes the entry into `src/plugins/catalog.js`. It needs Playwright and Pillow; the first lines of the script say how to get them. If that is too much, leave it out and say so in the pull request.
4. Open a pull request with a sentence about what it does, and a picture.

If you change the text of the guide in `src/supreme-plugdocs.js`, run `python3 tools/how-to-page.py` afterwards, so that the page on the website gets the same text.

### Please keep to these rules

- **Names that come from a file or from the person** (layers, documents, plugins) never go into HTML unescaped.
- **No keys, passwords or tokens in the code.** Nothing in the editor needs one.
- **Pictures stay on the computer.** The editor sends nothing anywhere, and it should stay that way.
- **Corners are square.** Rounded ones are an option people can switch on, so never write a fixed `border-radius`.
- **Anything that uses AI is marked**, so that “Remove everything AI” takes it out as well: `data-ai` on elements, `ai:true` on menu entries.
- Text in the interface says what a thing does, in plain words.

## License

By sending a change you agree that it may be used under the [MIT License](LICENSE), like the rest of the project. If you add something made by somebody else, it needs a license that allows this, and an entry in [THIRD-PARTY.md](THIRD-PARTY.md).
