# Pagefeedback

Find out which pages visitors find helpful and why. The JavaScript widget works on static sites, including GitHub Pages. You can add it to your HTML without running any server-side code on that site.

You can run one Pagefeedback server for all your sites. It stores feedback in SQLite.

**[Download the latest release for Linux x86-64](https://github.com/svandragt/pagefeedback/releases/latest)** to run Pagefeedback without installing Cip. Choose the `.tar.gz` bundle for the server, dashboard and widget, or [download the server binary alone](https://github.com/svandragt/pagefeedback/releases/latest/download/pagefeedback-linux-amd64). The release includes setup instructions and SHA-256 checksums.

The [server startup code](https://github.com/svandragt/pagefeedback/blob/v0.1.0/app/main.cip#L224-L245) shows how readable Cip can be.

Register your website in the private dashboard, choose a question and paste the snippet into your page template. Visitors can vote immediately and add a reason. Changing the vote clears the reason. Paths can contain up to 4,096 characters. Use HTTPS or localhost. Editing works across reloads in the same tab when session storage is available.

**What’s working** shows up to five pages with the biggest increases in upvotes. **What needs attention** does the same for downvotes. A page can appear in both lists. Until both periods are complete, the lists show current counts. Expand **All pages** to find any page with feedback.

The dashboard compares the last 30 complete UTC days with the preceding 30. With fewer than 30 votes in the recent period, it compares the last three complete months with the preceding three. The current month still appears in the monthly totals. Individual feedback expires after 90 days. Monthly counts remain.

## Screenshots

These screenshots use sample feedback.

### Dashboard

![The dashboard ranks increases in upvotes and downvotes side by side and shows recent feedback.](docs/screenshots/dashboard.png)

### Individual page feedback

![The page view shows visitor feedback and monthly vote totals.](docs/screenshots/page-feedback.png)

### Visitor widget

![A visitor selects No and can add a reason below the voting buttons.](docs/screenshots/widget.png)

## Run a local example

### 1. Download the bundle

Download the Linux x86-64 archive and `SHA256SUMS` from the [latest release](https://github.com/svandragt/pagefeedback/releases/latest). To build from source instead, follow the [development guide](docs/development.md).

### 2. Start the server

Follow the installation commands on the release page to verify and unpack the archive, create the local test credentials and start Pagefeedback. Leave the server running.

### 3. Start the local proxy

When the server prints `Listening on http://127.0.0.1:8733`, open a second terminal in the Pagefeedback directory and start nginx.

```sh
nginx -e stderr -p "$PWD/.local/" -c "$PWD/tests/nginx.conf"
```

### 4. Register the test site

Open [the dashboard](http://127.0.0.1:18733/dashboard/) and sign in as `owner` with password `local-test`. Enter `http://127.0.0.1:18734`, choose a question and select **Save site**. Register this site first because the example page uses site ID 1.

### 5. Check your first vote

Open [the test page](http://127.0.0.1:18734/page.html), choose **Yes** or **No** and send a reason. Reload the dashboard. Look for your reason under **Recent feedback**. Expand **All pages** and select `/page.html` to see the vote. The ranking uses complete periods, so today's vote appears in the monthly totals first.

### 6. Add the widget to your own site

For a live site, first follow the [hosting requirements](#hosting-requirements). Register the site's HTTPS origin, such as `https://example.com`, in your live dashboard. Copy the snippet under **Add feedback to your template** and paste it where the question should appear. This also works on static HTML pages.

### Customise an embed

Choose a default question in the dashboard. **Was this useful to you?** works for feedback about a service. To use different wording on one embed, add `data-question` with up to 200 characters of plain text. Blank or longer values use the dashboard question.

For a private page, set a fixed `data-path` label and add `referrerpolicy="no-referrer"` to the script tag. Use a literal label such as `/digest/:token` for every digest page. Keep private tokens out of the label. Only enable the embed once you have verified that the served widget supports `data-path`. Older scripts use the actual pathname. Replace `YOUR_SITE_ID` with the site ID from the dashboard snippet.

```html
<script defer src="https://feedback.example.com/widget.js" data-site="YOUR_SITE_ID"
        data-path="/digest/:token" data-question="Is this service useful to you?"
        referrerpolicy="no-referrer"></script>
```

Labels must start with `/` and contain at most 4,096 characters. Query strings, fragments and null characters are invalid. An invalid label disables the widget. Without `data-path`, the widget uses the page pathname. Embeds on the same origin with the same script URL, site and label share one vote per browser tab. Changes to the question leave previous votes grouped under that same label.

## Configure the server

The server listens on `127.0.0.1:8733` and opens `votes.sqlite3` by default. To change either setting, use `--port` or `--database`. Use a decimal port from 1 to 65535. You can separate an option and its value with a space or `=`. For example, `--port=09000` and `--port 9000` select the same port.

Run these commands from the unpacked bundle after stopping the example server.

```sh
./pagefeedback --help
(cd .local && ../pagefeedback --port 9000 --database votes.sqlite3)
```

Use a file path in an existing directory. Pagefeedback rejects SQLite URIs starting with `file:` and the in-memory database name `:memory:`. A new filename creates an empty database. To keep your feedback, point to the existing file. Relative paths start in the working directory. The server always reads `dashboard-origin` from that directory, even when the database lives elsewhere.

If you change the port, update all three `proxy_pass` targets in your own copy of `tests/nginx.conf` and reload nginx. The local example and tests use the default port.

## Register a site from a deploy script

Run `register-site` on the server with the website's origin and the database path that Pagefeedback uses. The command can run before the server starts. It prints the site ID to standard output.

```sh
site_id=$(./pagefeedback register-site --origin https://example.com --database ./votes.sqlite3) || exit 1
```

Use the captured ID for the widget's `data-site` attribute. Run the command as a user who can write to the database and its directory. It uses `votes.sqlite3` in the current directory if you omit `--database`.

Registering the same origin again keeps its site ID and votes. To change the question, add `--question 'Was this clear?'` using one of the dashboard presets. Without `--question`, a new site uses “Was this page helpful?” and an existing site keeps its question.

If SQLite reports that the database is busy, retry after the other write finishes.

## Hosting requirements

The local example uses HTTP and test credentials. Before you go live, check the following settings on a test server.

### Protect the dashboard

Keep the Cip listener private. Use HTTPS and protect all of `/dashboard/`, including its APIs, with Basic authentication and new credentials. Check that an unauthenticated request to `/dashboard/api/data` returns HTTP 401.

Set `dashboard-origin` to the exact public origin without a trailing newline in the server’s working directory. Preserve the browser’s `Origin` header and reject duplicate headers.

Set a `Content-Security-Policy` header on dashboard responses. Allow scripts and API connections from the dashboard’s own origin. Include `frame-ancestors 'none'` to prevent other pages from framing the dashboard. The dashboard uses an inline stylesheet. If you restrict styles, include its SHA-256 hash in `style-src` and check the hash after every build. Sign in and check that the dashboard loads its styles and data.

### Limit public requests

Serve `public/index.html` at `/`. Expose only `/`, `/widget.js`, `/v1/config` and `/v1/vote` without authentication. Set per-IP rate limits on the two API routes in your reverse proxy. Allow browser preflight requests (`OPTIONS`) separately. Check that excess requests return HTTP 429 and that a visitor on a registered site can still vote and add a reason.

### Plan backup expiry and recovery

Keep individual votes, reasons and edit receipts for at most 90 days from the vote date. A new database snapshot can already contain votes nearly 90 days old. Expiring snapshots after 90 days would keep those votes too long.

Test a restore in a separate directory. Check that expired details are absent and that monthly totals match the original counts. If you back up only site settings and monthly totals, you lose recent comments and the ability to edit previous votes. Comparisons that use daily votes can be incomplete for up to 60 days after recovery.
