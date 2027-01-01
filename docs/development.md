# Develop Pagefeedback

Clone the repository with `git clone https://github.com/svandragt/pagefeedback.git` and run `cd pagefeedback`.

## Install Cip once

Use Linux with Python 3.12 or later and uv. Ask for the Cip wheel and constraints file for the revision in [app/cip.toml](../app/cip.toml). If you have access to the private Cip repository, you can [prepare the wheel](https://github.com/svandragt/ciplang/blob/main/docs/toolchain.md#prepare-a-pinned-wheel) using the revision in [.cip-version](../.cip-version).

From the directory containing both files, run these commands.

```sh
uv tool install --constraints constraints.txt ./ciplang-0.1.0-py3-none-any.whl
export PATH="$(uv tool dir --bin):$PATH"
cip --version
```

Keep the PATH setting in your shell profile. Check that the full revision matches the project. To change versions, repeat the install command with `--reinstall` and the matching files. When updating Cip, update both pins together. Puffin reads `.cip-version` during deployment.

## Check the server

From the Pagefeedback repository root, run these commands.

```sh
cd app
cip fmt --idiomatic --check
cip check
cip lint
cip test
cip docs
cip run -- --help
```

## Build and run locally

Use a separate checkout because the tests change the example database. Install Node.js 24 or 26, npm, nginx, OpenSSL and SQLite. From the repository root, build the dashboard and start the server. Keep this terminal open.

```sh
npm ci
npm run build
mkdir -p .local/logs
printf http://127.0.0.1:18733 > .local/dashboard-origin
printf 'owner:%s\n' "$(openssl passwd -apr1 local-test)" > .local/passwd
(cd .local && cip run ../app)
```

Continue with [step 3 of the local example](../README.md#3-start-the-local-proxy). The server reads `dashboard-origin` and creates its database in the directory you run it from. To pass options, stop the example and run the following command from the repository root.

```sh
(cd .local && cip run ../app -- --port 9000 --database votes.sqlite3)
```

## Build the Linux executable

Include the whole `app/` directory when you build. Cip reads the queries in `app/sql/` at build time. The executable runs without those files.

Install Go 1.25 or later, a C compiler and SQLite development headers. From the repository root, run these commands.

```sh
mkdir -p .local
(cd app && cip build -o ../.local/pagefeedback)
.local/pagefeedback --help
```

The project enables SQLite. Keep the generated `THIRD-PARTY-NOTICES` alongside the executable and include the dashboard dependency notices when distributing the bundle.

## Check the example

### Test the command line

Stop the example server so port 8733 is free. From the project root, run the first command to test the interpreter. Run the second after building the Linux executable. Each test uses a temporary database.

```sh
node tests/cli.cjs cip run "$PWD/app" --
node tests/cli.cjs "$PWD/.local/pagefeedback"
```

### Test the dashboard and widget

Restart the example server with its default settings. Use Playwright Core with Chromium. Set `CHROME` to your Chromium executable if you use a separate installation.

```sh
npx --no-install playwright-core install chromium
node tests/periods.mjs
node tests/api.cjs
node tests/homepage.cjs
node tests/dashboard-registration.cjs
node tests/browser.cjs
node tests/widget.cjs
node tests/rankings.cjs
sqlite3 .local/votes.sqlite3 < tests/retention.sql
```

Restart the application twice. Run `node tests/retention.cjs` after each restart to check that expired votes count once.

## Rebuild the dashboard

After changing files in `dashboard/`, run `npm run build` and reload the dashboard. Include the generated `public/dashboard/` directory when you deploy. The widget runs separately from the dashboard.
