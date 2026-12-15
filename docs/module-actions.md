# Module actions (experimental, Companion 5.1.4)

Add element > Module item > Actions, choose a module item and its parameters, then add and save the panel. In view mode, pressing the native button requests dispatch through Companion. No Companion grid button is created.

The backend uses Companion's internal admin tRPC protocol to create a disabled, event-free trigger on demand and reuses it for the same connection, definition and configured options. It verifies the trigger before dispatch and never retries an ambiguous execution. A response acknowledges dispatch, not equipment confirmation. Managed triggers are visible in Companion and should not be edited. They are not yet automatically removed when widgets are deleted. Unsupported option types are blocked. The internal protocol is version-dependent; live hardware testing and feedback subscriptions remain pending. Keep both applications on a trusted private network.

The action button works only from a saved panel. Existing button-based widgets continue to work unchanged. Companion triggers are shared by equivalent bindings; duplicated widgets therefore reuse the same native trigger.

To change a binding, select the widget in edit mode and choose **Change action or parameters**. The existing widget label and appearance are preserved. After deleting or changing bindings, unused WebPanel-managed triggers can be removed manually in Companion's Triggers tab; removing a still-used trigger is safe because it will be recreated on the next press. Do not edit managed triggers. The button's accepted state is not feedback.

## Boolean feedback

Select an action button in edit mode, add feedback, choose a boolean module feedback and configure its parameters and active colour. Save and enter view mode. WebPanel provisions a managed expression variable in Companion and reads it every 500 ms; equivalent bindings reuse the same variable. Unavailable feedback is explicitly indicated and never treated as active. Advanced style/value feedback is not yet supported. Managed expression variables are visible in Companion and unused ones may be deleted manually. Do not edit them.

## Native inputs

Add Native fader or Text input, choose the action and select the value parameter in Properties. Set the range and optional variable readback. Save before operating. Fader dispatch occurs continuously while moving, coalescing intermediate values at up to 20 Hz per control; text dispatch occurs on Enter or Send. The backend uses one disabled trigger and a dedicated custom variable per binding, with a Companion expression as the dynamic parameter. Only expression-capable actions are suitable. Managed inputs can be deleted manually in Companion when no longer referenced. Actual dispatch speed depends on Companion round-trip latency. Automatic garbage collection remains separate work.

## Native channel strips

Add Native channel strip; configure the fader, pan, mute, solo, optional editable name and mono/stereo meter variables in Properties. Each slot has its own saved binding; duplicated strips have independent input identities. Numeric meters expect dB values and poll at up to 10 Hz. Configure each duplicated channel manually. Text passed to actions follows Companion's own parsing rules (some actions expand variable syntax). This is not a calibrated or hardware-tested mixer.

## Mixer EQ and rotary controls

The channel strip supports input gain, high-pass enable and frequency, EQ enable, low/high gain and frequency, and two parametric mid bands with gain, frequency and Q. Configure each optional slot independently using module actions, optional feedback or variable readback. Only bound controls are displayed. Rotary controls support vertical touch/mouse dragging and keyboard adjustment; frequency and Q may use logarithmic scaling. Default ranges are suggestions, not hardware specifications. The strip sends commands to Companion; it does not process audio. Resize the strip for the chosen controls.

## Stream monitoring widgets

Add Stream video, Stream chat or Web widget on the same canvas as mixer controls. Each is independently resizable and stores a source URL. YouTube live/watch URLs and Twitch channel URLs are converted to their provider embed URLs; chat uses the current WebPanel hostname. Generic embedded players (including externally hosted WebRTC/HLS player pages) and direct browser video are supported. Direct HLS depends on browser support. External sites can refuse embedding or autoplay; login and chat composition may depend on browser cookies and provider restrictions. No provider credentials, reverse proxy, audio capture or RTMP/RTSP/NDI receiver are built in. Frames are sandboxed without top navigation, popups or downloads, and no external content loads in edit mode. Use HTTPS for provider embeds where required; do not expose Companion publicly to make an embed work.

### Cropping embedded pages

Select an embedded media widget and use Crop and zoom in Properties. Top/right/bottom/left are unscaled source CSS pixels; zoom is 25–300%. The iframe viewport expands by the cropped amount, then scales and translates inside the clipped widget. The visible portion stays interactive. Live crop preview uses the actual widget dimensions and does not load external pages until explicitly opened. Reset restores an uncropped 100% view. These settings persist with the panel. Responsive websites may reflow as the viewport changes; this is viewport cropping, not DOM manipulation or bypassing embedding restrictions. Direct video still uses its existing fit controls.

## Channel generation and dynamics

Generate channels from a configured strip using explicit parameter paths and channel placeholders. Each generated strip has a new identity; unselected values are unchanged. Dynamics slots include compressor threshold, ratio, attack, release and makeup, gate threshold, range, attack and release, enable buttons, and eight auxiliary sends. Bind them to supported Companion actions and variable readback. Master/group roles are labels and dedicated native bindings, not a DSP or linked fader engine.

## Production tools and shared readback

Add Page navigation / banks, Connection status or Video multiview from the element menu. Page navigation switches existing panels; use separate panels as mixer banks. Connection status reports existing Companion satellite session state, not individual equipment connectivity. Multiview supports up to 16 sources with configurable tally variable per source. Shared readback batches up to 32 variable requests into a single browser request and deduplicates identical variables; the backend still queries Companion HTTP per unique variable. Widget and surface template files preserve bindings and must be reviewed before use on another host. Import/export is available in Properties.

## Interactive EQ graph

Enable Show interactive EQ graph. Bound gain/frequency pairs appear as draggable points; changes dispatch to the existing native inputs. Q readback influences the estimated curve. The graph assumes peaking biquads at 48 kHz, and is not a measurement or a model of shelf filters, bypass, or equipment-specific processing. Configure EQ readback variables for live state.
