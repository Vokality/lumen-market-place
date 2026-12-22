# Lumen extension marketplace

Submit a Ragdoll extension here to make it discoverable in **Settings → Extensions → Extension library → Discover**. This repository hosts reviewed listings and artwork. Your GitHub repository hosts the extension and its releases.

**You can test without a listing.** In Lumen, choose **Install from GitHub**, enter your public repository or release URL, review the trust warning and install. A direct install is local to that user. Anyone with a public URL can install it manually. Direct installs follow GitHub releases and never publish a listing. MCP servers use [Connections](https://github.com/Vokality/ragdoll/blob/main/docs/connections.md) instead.

## Submit an extension

1. Build a package that implements the [Ragdoll extension contract](https://github.com/Vokality/ragdoll/tree/main/examples/extension-weather). Read the [distribution guide](https://github.com/Vokality/ragdoll/blob/main/docs/site/extensions/distribution.md). Export `createExtension(config?)`, declare a stable lowercase ID, name, description, entry, provided capabilities, required and optional host capabilities, and set `canDisable: true` in `package.json#ragdollExtension`. Use a unique ID. Lumen reserves its built-in IDs.
2. Publish a public, stable GitHub release tagged `v1.0.0` for package version `1.0.0` (substitute your own version). Attach a gzip tar archive named, for example, `ragdoll-focus.tar.gz`. Include a single `package/` directory with `package.json`, the built entry and all runtime dependencies. No source ZIP, links, credentials, saved data or install scripts. Maximum 50 MiB compressed, 100 MiB unpacked and 10,000 files. Use letters, numbers, dots, hyphens and underscores in the filename, including lowercase `ragdoll`.
3. Install that exact release directly and test the features, setup, disable and removal in a separate development profile. Extensions execute code inside Lumen. Review what your extension can access, including network and filesystem access.
4. [Fork this repository](https://github.com/Vokality/lumen-market-place/fork), clone your fork and create a branch. Install [Bun 1.5.0](https://bun.sh) and run the following from the repository root. Replace the example publisher, version, asset, category, minimum tested Lumen version and release notes with your own.

   ```sh
   bun install --frozen-lockfile --ignore-scripts
   bun run submit your-account/focus 1.0.0 ragdoll-focus.tar.gz Productivity 0.1.12 "Start a focus session from chat."
   bun run check
   ```

   Use one of `Productivity`, `Creativity`, `Learning`, `Wellbeing`, `Games` or `Utilities`. Use plain text for the name (64 characters), description (240) and release notes (500). Extensions that provide `views` or `references` need a minimum Lumen version of 0.1.18 or later. The command downloads the archive, reads its manifest without executing it and writes `extensions/<id>/listing.json` with its SHA-256 digest. Fix manifest errors in your own release before resubmitting.

5. Optionally add a square `icon.png` (up to 128 KiB) and a screenshot named `preview.png` (up to 1 MiB) in the same folder. Maximum 2400 pixels per side. Remove personal information and confirm you have the rights to the artwork. Use one extension folder per PR. Keep generated files, packages, workflow changes and featured placement requests out of the submission.
6. Commit your folder, push to your fork and [open a pull request against main](https://github.com/Vokality/lumen-market-place/compare). Complete the template. Include your relationship to the publisher, test instructions, data handling, external services and any new capabilities. Never include API keys, passwords or tokens.

## Review and publication

PR checks validate the catalog, the changed release archives, manifest fields, file layout, sizes and hashes. Checks do not install or execute submitted extensions. A passing check does not publish your listing. Vokality maintainers review publisher ownership, source, release contents, compatibility, permissions, privacy and screenshots before merging. Be prepared to document how to reproduce your build. A listing is not a security guarantee or sandbox.

After merge, [GitHub Actions](https://github.com/Vokality/lumen-market-place/actions/workflows/catalog.yml) rebuilds the index on main, signs it with Ed25519 and publishes two feeds on the catalog branch. Lumen 0.1.18 and later read [catalog-v2.json](https://raw.githubusercontent.com/Vokality/lumen-market-place/refs/heads/catalog/catalog-v2.json). Lumen 0.1.17 reads [catalog.json](https://raw.githubusercontent.com/Vokality/lumen-market-place/refs/heads/catalog/catalog.json), which leaves out capabilities added since then because that version rejects a catalog containing a name it doesn’t know. Reopen Discover or refresh after GitHub caches expire. Users choose whether to install. No Lumen release is needed to list a compatible extension. A failed publish leaves the previous feeds in place.

## Updates and removal

For an update, keep the same ID and repository, publish a higher version, test upgrading with existing data, rerun the submit command with new notes, then open another PR. CI compares your submission with the previous listing on main. It rejects repository changes, downgrades and replacements of an asset at the same version. Artwork and description corrections can keep the same archive if its metadata still matches. Marketplace users only receive reviewed versions. If an archive no longer matches its digest, Lumen rejects the download. Publishing a new GitHub release alone does not update the marketplace.

To delist, open a PR deleting the extension folder, explain why and ask a maintainer to remove any featured placement. Delisting stops discovery and marketplace updates. It does not remotely uninstall user copies. Report sensitive issues privately to the maintainers without posting exploit details or user data in a public PR.

## Maintainer checklist

- Check the changed folder, release, source and author independently. Reject ID takeovers, silent replacements and unexplained ownership changes. Require a higher version for any new archive. Inspect every permission change and test installation, upgrade, disable and removal in isolation.
- Keep `featured.json` limited to reviewed IDs. PR jobs have read access and no signing key. Never run submitted extension code in a publishing job or expose secrets to a fork.
- Run `bun run typecheck`, `bun run lint`, `bun run test` and `bun run check` before publishing. Local check validates every listing. CI downloads changed releases and rebuilds the full catalog. Use the manual workflow on main to revalidate every release.
- The signing job checks the repository secret `CATALOG_SIGNING_KEY` (base64 PKCS#8 DER) against `catalog.pub`. Lumen pins the public key. Coordinate key rotation or incompatible changes to `scripts/schema.ts` with a Lumen client release first. Never commit a private key.
- To support a new capability, add it to `scripts/schema.ts` and record the Lumen release that introduces it in `scripts/review.ts`. Submissions must then require that version. Copy the schema to `apps/chat/shared/marketplace.ts` in Ragdoll.

## Preinstalled extensions

Lumen includes local copies of the reviewed Vokality releases for Canvas, Daily briefing, Flash Cards, Habit companion, Pomodoro Timer, Tic-Tac-Toe, Virtual garden and Weather. You can disable, remove, reinstall and update them through the library. Character, Notes, Task Manager and Working List are part of the app.

These eight marketplace IDs are reserved for the matching `Vokality/ragdoll` release assets. Their first release is a coordinated migration from the app. Subsequent releases follow the same version, review and digest checks as other listings.
