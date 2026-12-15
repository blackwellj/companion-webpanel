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

## Check what is running

Open **Help → Features** and record the **Build** line. It shows the desktop package version and full Git revision, and flags local edits. A build from an exported source tree may say "revision unavailable"; don't treat it as a verified candidate. Compare the line with `BUILD-IDENTITY.json` in the CI artifact, then verify the downloaded binary against `SHA256SUMS.txt`. Candidate filenames alone don't distinguish multiple builds of the same version.

On Windows, get the checksum with `Get-FileHash -Algorithm SHA256 .\Sidekick-Setup-<version>-x64.exe` (replace the filename with the downloaded one). On macOS use `shasum -a 256 Sidekick-<version>-<arch>.dmg`. Compare the full checksum, not just its first few characters.

## Update and recover

- Schedule upgrades outside show time. Keep the previous known-good installer or portable executable and its checksum. This project does not yet install desktop updates automatically.
- Quit Sidekick from its tray menu before backing up or installing. Copy the entire `%APPDATA%\CompanionWebpanel` folder (Windows) or `~/Library/Application Support/CompanionWebpanel` (macOS), plus the active settings file if it is stored elsewhere. Keep backups private; they may contain network details and credentials. A custom profile set by `SIDEKICK_LOCAL_PROFILE` must be backed up separately.
- Install the verified candidate or run its portable executable. The portable app still uses the same profile by default. Check the Build line, settings file, dashboard, module feedback, and mixer controls with a simulator before testing any live equipment.
- To roll back, quit the candidate and run or reinstall the previous binary. If layout or settings changed, preserve a copy of the current profile, then restore the pre-update profile and separately selected settings file while Sidekick is closed. Reopen and verify the Build line and configuration before operation.
