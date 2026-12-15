<div align="center">
  <img src="assets/icon.png" alt="FMHY" width="156">
  <h1>FMHY Vault</h1>
  <p>Browse the <a href="https://fmhy.net/">Free Media Heck Yeah</a> directory on Android.<br>Find a resource, save it to a collection and keep the directory available offline.</p>
  <p><a href="https://github.com/jarell444/fmhy-vault/releases/latest/download/FMHY-Vault.apk"><strong>Download the Android APK</strong></a> · <a href="https://github.com/jarell444/fmhy-vault/releases/latest">Release notes &amp; checksum</a> · <a href="#install-or-upgrade">Upgrade guide</a></p>
</div>

> **Coming from the public v1.1 release?** Export your Essentials backup and verify that you have the JSON file before uninstalling. Android requires a fresh install because the signing certificate changed.

<p align="center">
  <img src="screenshots/browse.png" alt="Browse nine categories on the black Vault theme" width="31%">
  <img src="screenshots/music.png" alt="Searchable Music subcategories with resource counts" width="31%">
  <img src="screenshots/appearance.png" alt="Midnight theme with a rose accent and glow header" width="31%">
</p>

## What’s new in 2.0

**Find things faster.** Browse nine categories, search subcategories by name and sort results alphabetically. Switch between All, Recommended and Saved. Resource cards now have cleaner descriptions, recognisable logos and expandable alternate links.

**Build your own library.** Long-press a card or tap its three dots to share a link, pin it to Home or file it in a collection. Export bookmarks, pins and collections as JSON in Settings → Backup & restore.

**Make it yours.** Try Vault for a true black background, Midnight for deep blue or Material for softer colours. Mix seven accents with Wave, Glow or Plain headers. Adjust density, text size, motion and optional haptics in Settings → Appearance.

**Catch up after a sync.** Settings → What’s new compares unique links with your previous download. It shows additions, updates and removals alongside a selection of changed resources. Bookmarks survive directory removals.

**Use the tools offline.** The Base64 utility encodes and decodes on your device. Base64 is not encryption. You can browse the cached directory offline, but opening external sites needs a connection.

## Install or upgrade

1. Download **FMHY-Vault.apk** from [GitHub Releases](https://github.com/jarell444/fmhy-vault/releases/latest). The adjacent SHA-256 file lets you check the download.
2. **Public v1.1** users should export Essentials to a safe location, verify the backup, then uninstall v1.1. Uninstalling clears local app data. **Phase 3 testers** can install over the test build because the certificate matches.
3. Open the APK on Android and approve the installation. If prompted, allow installation from your browser or file manager for this install.
4. Connect to the internet for the first sync. Restore any Essentials or Vault backup under **Settings → Backup & restore → Import JSON**.

## Privacy

Bookmarks, settings and cached directory data stay on your device. Recently visited is off by default. Enable it in Settings → Privacy to keep the last 30 resources you open. Turning it off clears the list. Backups exclude visit history.

Sync downloads directory files from [fmhy/edit](https://github.com/fmhy/edit) on GitHub. Local icons are bundled. Choosing Online icons sends additional site domains to DuckDuckGo. Opening a resource connects to its destination.

## Development

Use Node.js 20, JDK 17, Android SDK 34 and ImageMagick. From a clean checkout run the following commands.

```sh
npm install
npx cap add android
npx cap sync android
bash scripts/prepare-android.sh
cd android
./gradlew assembleDebug
```

For browser development run `python -m http.server 8080 --directory www` from the repository root. Run `python tests/smoke.py` with Python Playwright and Chromium installed. For distribution, build with `assembleRelease` and sign the resulting APK with the same private signing identity as the previous release. Keep signing material outside the repository.

## Credits

FMHY Vault is an independent, unofficial project built with [Capacitor](https://capacitorjs.com/) and assistance from AI coding tools. It is unaffiliated with FMHY. Thanks to the FMHY community for maintaining the directory, [Lucide](www/lucide-license.txt) for interface icons and [Simple Icons](www/brands/LICENSE.md) for brand artwork. Third-party sites and trademarks belong to their owners. Follow applicable laws and service terms when using external resources.
