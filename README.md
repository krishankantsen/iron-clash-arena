# Iron Clash Arena — Cinematic Combat (v5)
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
