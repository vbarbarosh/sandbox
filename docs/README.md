# sandbox

The whole app is one page, [src/index.html](../src/index.html). Its editor,
previews and fonts load from CDNs, so it needs the network.

## What it does

- Snippets in folders, in the sidebar, with a search over their names.
- A new file starts from a template: HTML, JavaScript, PHP, Markdown, JSON, XML,
  draw.io or Excalidraw. The wizard's Node.js tab makes a project instead, a
  folder with package.json and index.js: Hello, or Hello Express. The wizard
  opens where it was left, its tab and its last pick.
- Four Node.js examples come with a database, running in the program itself,
  in memory: SQLite (Node's own node:sqlite), PostgreSQL (PGlite), Valkey, the
  open fork of Redis (valkey-wasm, through ioredis), and MongoDB through its
  own driver, mongodb, talking MongoDB's wire protocol to easydb-server, a
  look-alike in plain JavaScript listening on MongoDB's port (no transactions,
  $lookup or $facet): nobody has built the real server for WebAssembly. Its
  project's .npmrc leaves out easydb-server's optional SQLite storage, a
  native addon npm would try to download and build in vain.
  PostgreSQL and Valkey are built to WebAssembly and
  need what BrowserPod's WebAssembly lacks, Global and Tag among them: their
  project's wasm-fill.js takes it from the browser's own. MySQL through
  MariaDB (lite4mariadb) does not run there: it starts 16 threads sharing one
  WebAssembly memory, and in BrowserPod it never finishes starting.
- The code on the left, the result on the right, redrawn a moment after
  each change:
  - HTML runs in a sandboxed frame; its console output and uncaught errors
    show in the console under the preview;
  - PHP runs in the page, PHP 8.4 built to WebAssembly
    ([php-wasm](https://github.com/seanmorris/php-wasm)): the preview shows
    what the file prints;
  - Markdown and MDX are rendered;
  - JSON opens in a JSON editor;
  - draw.io and Excalidraw files are edited as diagrams;
  - images, audio, video and PDF are shown;
  - a .js file in a folder with package.json runs in Node.js 22, in
    [BrowserPod](https://browserpod.io): its terminal takes the preview's place,
    npm install runs first when package.json changed, and Stop ends a server.
    It needs the page cross-origin isolated: in Chrome and Edge a service
    worker of the sandbox makes it so, reloading the page once on the first
    visit. Opened from a file, or in Firefox or Safari, the project does not
    run.
- Files dropped on the page become snippets. A file pasted into an HTML or
  Markdown snippet is saved next to it, and a reference to it goes in at
  the cursor.
- `?open=<address>` opens an HTML page of any site that lets others read it:
  it becomes a snippet, in a folder named as the first part of the address's
  path, and runs. The files of its site that it loads by a relative address,
  scripts, styles, pictures, fonts, sound and video, come with it, 50 files
  and 2 MB at most, and pages from one folder of a site share them. The same
  address opens the same snippet again, with the newest text of the page and
  of its files, each until it is changed by hand. The page may be a
  stranger's: it sees none of your other snippets, they do not see it, and
  nothing of it runs in PHP or Node.js. An address with `&`, `#`, `+` or `%`
  in it is encoded first, by encodeURIComponent.
- A snippet is copied to the clipboard or exported as .html; all of them
  are exported as one .zip; the preview opens in a tab of its own.
- A light and a dark theme.

## Practice

[src/practice.html](../src/practice.html), a page of its own beside the
sandbox, runs tree and array algorithms and MongoDB writes to practise on
the same engine: [Practice](practice.md).

## Where the snippets are kept

In the browser's localStorage, on this device only. Tabs open on one
workspace keep each other's changes: what one saves shows in the others at
once, and a file changed in two of them is as it was changed last. Which file
is open, the search and the layout are each tab's own, and a reload opens the
tab's own file again.

Opened with `?note=<uid>` by a notes server, the page edits that note's files
instead, and keeps its own settings in the note's
`apps/sandbox/settings.json`.

## Other sandboxes in a browser

- [WebVM: A virtual Linux environment running in the browser via WebAssembly](https://webvm.io/)
- [CheerpX: Native code virtualization as a JavaScript library](https://cheerpx.io/docs/overview)
- [BrowserPod 4.0: the microVM that runs in the browser, now free for any use](https://browserpod.io/blog/browserpod-40/)
- [BrowserPod: Real Node.js, in the browser tab](https://browserpod.io/runtimes/node/)
- [BrowserCode: A browser-based playground for fast-prototyping full-stack apps and sharing them instantly](https://browsercode.io/)
- https://github.com/leaningtech/browserpod-meta
- [Php-Wasm: PHP in Browser, powered by WebAssembly](https://php-wasm.seanmorr.is/demos.html)
- [WordPress Playground](https://playground.wordpress.net/)
- https://3v4l.org/
- [Mongo playground: a simple sandbox to test and share MongoDB queries online](https://mongoplayground.net/)
- [MongoDB Search Playground: search indexes and queries tried without an Atlas account, cluster or collection](https://search-playground.mongodb.com/tools/code-sandbox/snapshots/new)
- [v86: x86 PC emulator and x86-to-wasm JIT, running in the browser](https://github.com/copy/v86)
- [Browser Shell: a Linux VM mounting a JS filesystem with a Service Worker web server](https://humphd.github.io/browser-shell/)
- [browser-vm: the small Linux of Browser Shell, a Buildroot image for v86](https://github.com/humphd/browser-vm)
- [BrowserVM: browserscale's script runtime inside its cloud browsers, for automation](https://browserscale.cloud/browservm)

## Databases in a browser

- [SQLite](https://sqlite.org/): [its official WASM build](https://sqlite.org/wasm), or [sql.js](https://sql.js.org/)
- [PostgreSQL](https://www.postgresql.org/): [PGlite](https://pglite.dev/), [its repository](https://github.com/electric-sql/pglite)
- [MariaDB](https://mariadb.org/), the MySQL dialect: [lite4mariadb](https://lite4mariadb.shyim.de/)
- [Redis](https://redis.io/): [Valkey in the v86 emulator](https://valkey.io/try-valkey/); [wadis](https://github.com/cah4a/wadis) is a WASM build for Node.js and Bun tests, not for a browser
- [MongoDB](https://www.mongodb.com/), its query language: [mingo](https://github.com/kofrasa/mingo), plain JavaScript over objects in memory, no WASM; its wire protocol, for its own drivers: [easydb-server](https://github.com/MauricioPerera/easydb-server), a look-alike in plain JavaScript for Node.js
- [OxiDB](https://oxidb.baltavista.com/), a document database in Rust with MongoDB's query language: [its WASM build](https://oxidb.baltavista.com/wasm/) runs in a page, but speaks no wire protocol for MongoDB's drivers, and [its license](https://oxidb.baltavista.com/license/) makes shipping it inside a product a commercial deal

## Vocabulary

The words the sandbox uses for its things, and the ones it leaves out:
[Vocabulary](vocabulary.md).
