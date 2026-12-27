# Pagefeedback

Register your website in the private dashboard, choose a question and paste the snippet into your page template. Visitors can vote immediately and add a reason. Changing the vote clears the reason. Paths can contain up to 4,096 characters. Use HTTPS or localhost. Editing works across reloads in the same tab when session storage is available.

The dashboard compares the last 30 complete UTC days with the preceding 30. With fewer than 30 votes in the recent period, it compares the last three complete months with the preceding three. The current month still appears in the monthly totals. Individual feedback expires after 90 days. Monthly counts remain.

## Run a local example

Use the [Ciplang](https://github.com/svandragt/ciplang) revision in `.cip-version`. Set `CIPLANG_HOME` to its checkout and run `uv sync --project "$CIPLANG_HOME" --locked`. You also need nginx, OpenSSL and SQLite. Use a disposable checkout for tests. The tests change the local database.

Use Node 24 or 26 and npm to build the dashboard. From the project root, run the following commands to build it and start the application.

```sh
npm ci
npm run build
mkdir -p .local/logs
printf http://127.0.0.1:18733 > .local/dashboard-origin
printf 'owner:%s\n' "$(openssl passwd -apr1 local-test)" > .local/passwd
(cd .local && "$CIPLANG_HOME/.venv/bin/cip" run ../app)
```

In a second terminal, start the local test proxy.

```sh
nginx -e stderr -p "$PWD/.local/" -c "$PWD/tests/nginx.conf"
```

Open [the dashboard](http://127.0.0.1:18733/dashboard/) with username `owner` and password `local-test`. Register `http://127.0.0.1:18734` first so it gets site ID 1. Open [the test page](http://127.0.0.1:18734/page.html) and vote. Reload the dashboard to see new feedback.

## Check the example

Use Playwright Core with Chromium. Set `CHROME` to your Chromium executable if you use a separate installation.

```sh
npx --no-install playwright-core install chromium
node tests/periods.mjs
node tests/api.cjs
node tests/browser.cjs
sqlite3 .local/votes.sqlite3 < tests/retention.sql
```

Restart the application twice. Run `node tests/retention.cjs` after each restart to check that expired votes count once.

## Rebuild the dashboard

After changing files in `dashboard/`, run `npm run build` and reload the dashboard. Include the generated `public/dashboard/` directory when you deploy. The widget runs separately from the dashboard.

## Hosting requirements

The example uses local test credentials and HTTP. Keep the Cip listener private. Use HTTPS and protect the whole dashboard including its APIs with Basic authentication. Set `dashboard-origin` to the exact public origin without a trailing newline in the directory that holds `votes.sqlite3`. Preserve the browser Origin header, reject duplicates and restrict public routes to the widget and the two versioned endpoints. Configure rate limits and backup expiry before going live.
