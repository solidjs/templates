## Solid with a background job

Save a monthly CSV request in a Solid 2 app. Close the tab, run a separate Node process, then come back for the file. This example uses local SQLite and synthetic rows. You can try the whole handoff without a queue service or an account.

### Try it

Use Node 24.20 or later on the 24.x line and pnpm. In the project root, run

```sh
pnpm install
pnpm setup:worker
pnpm dev
```

Setup runs the pinned `@primitivesystemsdev/first-worker` initializer once. It creates `first-export/` with editable source and refuses to overwrite an existing directory.

1. Open the local URL and choose **Save or check**. November 2026 stays pending even if you reload the page.
2. In a second terminal at the project root, run `pnpm worker`. It finishes the oldest pending request and exits. Run it again to see `idle`.
3. In the same browser session, choose the same month and click **Save or check** again. **Download CSV** returns 100,000 rows plus a header.

### Where the work happens

- `src/App.tsx` submits a month only when you click. There is no polling.
- `src/middleware.ts` gives the browser an HTTP-only session cookie before the first write. Each browser session and month maps to one request ID. If you lose the reply, repeating the same POST recovers the saved request. A GET checks the stored byte count and SHA-256 before serving the CSV.
- `first-export/worker.mjs` owns `first-export/first-export.sqlite`. Edit `buildExport` to change the rows. Pick a new month to try the change, since the first saved result wins. Concurrent workers can repeat computation.

### Build and test

After setup, `pnpm test run` checks the UI, `pnpm build` builds the app and `pnpm test:export` exercises the built handler and a real worker against a temporary database. Run `pnpm start` from the project root for the Node server on localhost.

Keep this demo local. Both processes need the same writable directory. The handler starts a short CLI process for each save or read and buffers up to 4 MiB. For a shared app, use your authenticated account and report version in the request ID, check access again on download, bound submissions and clean up old files. The browser cookie only separates demo sessions.
