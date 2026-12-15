# Supply chain

What Vigia trusts to build and ship, how each piece is pinned, how it is checked, and what is left.
Updated 2026-12-15 (block 10, step 5). Decision record: `docs/adr/0014-release-integrity.md`.

## What is pinned and how

| Piece | How it is fixed |
| --- | --- |
| npm packages | `pnpm-lock.yaml`, installed with `--frozen-lockfile` in CI, demo and Docker builds. |
| Base images (`node`, `postgres`, `caddy`) | Version and `@sha256:` digest in every `FROM` and in the compose file. Dependabot proposes new digests. |
| GitHub Actions | Every `uses:` points to a 40-character commit SHA with the version in a comment. Checked with a grep over `.github/workflows/`. |
| CI tools (gitleaks, Trivy) | Downloaded by exact version and checked with `sha256sum -c` before running. |
| Own images in a release | In the bundle's compose file each image is `<image>:<sha>@sha256:<digest>`. The digest is read at release time from the image that the commit's short-sha tag points to (CI scanned and pushed it; the release stops if it is missing). |
| The release files | `vigia-bundle.tar.gz` and `install.sh` have a GitHub provenance attestation; `SHA256SUMS` is published next to them. The bundle is byte-for-byte reproducible from the same input (bats test). |
| Demo publishing | Wrangler is installed by exact version (`4.173.1`) in an empty folder at publish time. See "Remaining risk". |

## What is checked, and when

- `pnpm audit --audit-level high` on every CI run (fails the build).
- Dependabot: npm, Actions and Docker, weekly. Security alerts open on their own.
- Trivy on the 6 own images before they are pushed: `CRITICAL` and `HIGH` with a fix available fail the build.
- gitleaks over the whole git history on every CI run, and over the demo build before publishing.
- The release flow stops if any of the 6 images is missing for the tagged commit, and runs shellcheck and bats first.

## Verifying a release

```bash
gh attestation verify vigia-bundle.tar.gz --repo ariinromeror/vigia
sha256sum --check SHA256SUMS
```

## Decisions about alerts

| Date | Alert | Decision |
| --- | --- | --- |
| 2026-12-15 | #2 `minimatch` GHSA-3924-r96c-gp9w (low) | Fixed: the lockfile moved from 11.0.9 to 11.0.13 (`pnpm update -r --depth Infinity minimatch`). It was also reachable at run time through `@fastify/static` → `glob`, so it was not only a development matter. `pnpm audit --prod` now reports nothing. |
| 2026-12-15 | #1 `esbuild` GHSA-67mh-4wv8-2f99 (moderate) | Closed as tolerable risk. The vulnerable copy (`<= 0.24.2`, here 0.18.20) comes from `drizzle-kit` → `@esbuild-kit/*`. The flaw is in esbuild's development server, which `drizzle-kit generate` never starts. `drizzle-kit` is a development dependency of `@vigia/db`, absent from the images, and `pnpm audit --prod` does not list it. The latest stable `drizzle-kit` (0.31.11) still depends on it; look again when a new version drops `@esbuild-kit`. |

## Remaining risk

- **Trust in GitHub and GHCR.** The attestation proves the release workflow of this repository built the files; it does
  not help if the GitHub account or repository itself is taken over. Two-factor login and the protected `demo`
  environment are the defence; offline signatures were rejected in ADR 0014.
- **`install.sh` checks only `SHA256SUMS`.** That file comes from the same place as the bundle, so it detects damage,
  not tampering. Whoever wants proof runs `gh attestation verify` as above.
- **npm packages are not reviewed by hand.** The lockfile and the audit stop known problems and silent changes, not a
  new malicious version that a maintainer publishes and Dependabot proposes. Each Dependabot change goes through CI
  and a look at the diff of the lockfile.
- **Wrangler has no lockfile.** `demo.yml` installs `wrangler@4.173.1` with npm in an empty folder (pnpm refuses to add
  packages to the workspace root), so its own dependencies are not pinned. The Cloudflare token it receives only has
  "Pages · Edit" on one account and lives in the `demo` environment, limited to `main`. Idea for later: a small folder
  with its own `package-lock.json` installed with `npm ci` (see `docs/IDEAS.md`).
- **First install still uses two tags.** Before the stack starts, the installer makes the backup key
  (`vigia-backup:<sha>`, `age-keygen`) and the phone-alert keys (`vigia-worker:<sha>`) with `docker run` by tag, not
  by digest. Everything that runs afterwards, and every update, uses the digests of the bundle's compose file. A moved
  tag would matter only at that first install. Idea for later: read those two references from the bundle's compose
  file (see `docs/IDEAS.md`).
- **Tags are still published next to digests** (`:<sha>`, `:main`).
