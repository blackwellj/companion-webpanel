# Rehearse Sidekick before a show

Use an isolated Sidekick profile and a rehearsal Companion, never the in-use show configuration for these checks. **Test this control** can send a real command if you deliberately arm it, so confirm what the saved binding controls before enabling the send button.

## Verify one control

1. In **Edit**, select a widget and open **Test this control** in Properties. Inspect its saved Companion host and action, cue location, or readback source. For a strip or virtual deck, select the specific control/key.
2. Start with **Read feedback only** if a source is configured. This does not dispatch a command. Save the settings before testing a changed binding.
3. If it is safe to operate the rehearsal target, enter a test value when needed, check the confirmation and choose **Send test command**. Compare the report with what you observe on the rehearsal equipment. **Sent** on a cue means the press and release were sent to the Companion link; **Accepted** on a module action is not proof that equipment acted. A value that did not change is not determined to be a success.

## Verify recovery before relying on it

In an isolated profile, create a second panel and copy its Device Link. In Edit's **Switch panel** menu, delete that second panel. Restart Sidekick and check that opening its old explicit link does not operate another panel. In **Recently deleted**, restore it and confirm the old link opens the same panel again. The shelf keeps up to ten panels without silently evicting an older one; restore one or deliberately purge a recovery copy before deleting an eleventh. Operators cannot read the recovery shelf. Keep a separate profile backup outside this shelf.

## Physical release gate

- **Tablet:** use the actual operator tablet on the intended rehearsal network. Swipe starting on a test cue (nothing fires), then deliberately tap (one cue). Check a held cue if the show uses one, and verify that lifting or leaving the view releases it. Check that zoom and scrolling still reach the controls.
- **Keyboard:** Tab to three named cues, fire by Space or Enter, and check a held cue releases. Switch focus mid-hold to exercise cancellation. Use visible, independent confirmation rather than trusting only a badge.
- **Transfer:** export a disposable control group from Companion A and import it on a panel for Companion B. Map the intended host and, for relocated non-internal module connections, pick the destination connection explicitly. Confirm the cue coordinate/variable and action options on B; test one harmless binding. Read back the changed value on B and confirm A did not change.

GitHub CI also runs a two-instance Companion check using isolated containers and no equipment. It verifies that a saved binding moved to the destination reaches only that Companion instance. It does not replace the physical tablet or hardware rehearsal.
