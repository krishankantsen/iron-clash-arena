# Iron Clash Arena — Motion Capture Combat (v6)
Original browser fighting game with eight rigged human characters and actual skeletal motion clips; CPU, local and private online multiplayer. 
## Build
Node 20+; run npm run check, npm run build, then serve dist/ using an HTTP static server. The build fetches pinned GLBs, checks their headers, skinning, required clip names and compatible rig channels, and bundles them in dist/. No account or paid API is required. Only selected fighters load at runtime. The procedural models are a recovery fallback. For production, Vercel uses vercel.json.
## Graphics and motion
Rocketbox models and UAL animation clips retargeted by the IRONBLOOD project; see THIRD_PARTY_NOTICES.md. The animation mixer uses looped stance/locomotion, one-shot strikes/hit reactions, a knockout pose, and crossfades. Movement and collision remain controlled by the independent game simulation. Some kicks are hand-keyed rather than motion-captured. Side movement uses the existing walk cycle and has not been visually calibrated. 
## Controls
P1 A/D, Q/E sidestep, W jump, S guard, F/G/H attacks, R special. P2 arrows, I/O sidestep, J/K/L attacks, U special. Standard gamepad mapping and P1 touch controls.
## Multiplayer
PeerJS public signalling/WebRTC, host authoritative. Restrictive networks may require TURN. Private rooms only; no ranked/anti-cheat service. 

## Cinematic combat v5
- Eight gameplay style profiles with distinct timing, reach, kick damage, guard and recovery.
- Directional contact windows, acceleration, decaying impact impulse, body separation and hit reactions.
- Grounded two-joint CCD foot correction for recognized leg rigs; optional sidestep clips, walk fallback.
- Three optional 1K HDR environment probes and a procedural stage-detail pass. Studio probe fallback when HDRI is unavailable.
- Local snapshot-based 0.38x knockout replay with cinematic camera; live match authority is never rewound.
- Clothing material refinement for recognizable garment meshes; no new costume meshes shipped.
## Genuine motion capture workflow
The bundled motion set is a mixture of skeletal clips and hand-keyed combat; its motion-capture provenance is not verified. For authentic capture, obtain licensed recordings, retarget to the exact Rocketbox joint names in Blender, remove locomotion root translation, and export animation-only GLBs under assets/mocap/<character-id>.glb. The build validates joint-channel compatibility and publishes a manifest; the runtime prefers matching capture clips over bundled clips. Supported character IDs are listed in human-assets.js. Standard clip names are REQUIRED_CLIPS; additional sidestep_left and sidestep_right are recognized. Include redistribution rights and source credits for any supplied recordings. No newly sourced capture files are bundled in v5.
## Validation
Run npm run check and npm run build, then test CPU/local/online matches, especially lateral dodges, foot contacts, blocked strikes, KO replays and low-graphics mode. Visual tuning and cross-device multiplayer testing are required before release.

## Real human capture v6
Build downloads six original human BVH recordings from Experiential Technologies' G1 Moves dataset (CC BY 4.0), using one resolved immutable source revision per build. No robot motion is used. The browser matches anatomical joint names, transfers world-space rotations to the Rocketbox rig while preserving target bone lengths, automatically segments a strike using hand/foot speed, and synchronizes the estimated contact with game timing. A per-fighter mapping chooses compatible strike categories. The HUD asset status reports active capture counts rather than claiming that every motion is captured. If downloads, rig matching, or parsing fail, the original animations remain active.
This is an experimental automatic retarget; human review of joint alignment and strike segmentation is required. Walking, jumping, knockouts, and some attacks still use bundled animations. No new costumes or models are included.

## Stability release 6.1
The game boots on a lightweight Canvas renderer, then upgrades to the selected local 3D engine without blocking the menu. Balanced graphics avoids expensive shadow maps and HDR probes; High enables them. Safe Graphics can be activated during a match without resetting scores. Unverified motion-capture retargeting is explicitly opt-in and off by default. Engine and PeerJS assets are served from the deployment itself. Keyboard taps, touch input and held attacks are buffered, and frame-rate independent combat continues if WebGL fails.
npm test runs headless DOM regression tests; npm run build followed by npm run test:browser runs actual Chromium smoke tests on the local build. These are not a substitute for human visual inspection, real-device performance checks, or live two-peer network testing.
