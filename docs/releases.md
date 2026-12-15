# Sidekick release process

The initial candidate is v0.1.0-alpha.1. It is experimental. No signed/notarised or public release is implied by a successful build.

1. Run the Build and test workflow for the exact candidate commit.
2. Run Desktop release candidates for Windows x64 and macOS arm64/x64. It packages unsigned portable and NSIS Windows executables and macOS DMGs, and uploads artifacts with SHA-256 checksums.
3. Download artifacts from the matching commit only. Check executable launches, settings selection, browser access, tray and application shutdown on actual OS installations. Test upgrade from existing settings and uninstall retention. Complete the alpha test matrix.
4. Record pass/fail results and known limitations. Promote only verified changes to main.
5. Create a GitHub prerelease tag matching the package version; attach tested binaries, checksums and corresponding source under GPL-3.0, including build scripts and dependency notices. Include release notes and explicitly state signing status.
6. Do not publish if packaging or practical tests fail. Keep the previous working version available.

GitHub Actions artifacts are candidate builds, not publicly announced releases. The maintainer controls publication. Windows SmartScreen and macOS Gatekeeper may warn about unsigned software. Do not advise disabling system-wide protections.

Settings remain under the original CompanionWebpanel path for backwards compatibility. Back up the entire settings directory and any separately selected settings file before upgrading. Uninstall must not delete user data.
