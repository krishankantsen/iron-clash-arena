# Iron Clash Arena — Human Combat (v4)
Original browser fighting game with eight rigged human characters and actual skeletal motion clips; CPU, local and private online multiplayer. 
## Build
Node 20+; run npm run check, npm run build, then serve dist/ using an HTTP static server. The build fetches pinned GLBs, checks their headers, skinning, required clip names and compatible rig channels, and bundles them in dist/. No account or paid API is required. Only selected fighters load at runtime. The procedural models are a recovery fallback. For production, Vercel uses vercel.json.
## Graphics and motion
Rocketbox models and UAL animation clips retargeted by the IRONBLOOD project; see THIRD_PARTY_NOTICES.md. The animation mixer uses looped stance/locomotion, one-shot strikes/hit reactions, a knockout pose, and crossfades. Movement and collision remain controlled by the independent game simulation. Some kicks are hand-keyed rather than motion-captured. Side movement uses the existing walk cycle and has not been visually calibrated. 
## Controls
P1 A/D, Q/E sidestep, W jump, S guard, F/G/H attacks, R special. P2 arrows, I/O sidestep, J/K/L attacks, U special. Standard gamepad mapping and P1 touch controls.
## Multiplayer
PeerJS public signalling/WebRTC, host authoritative. Restrictive networks may require TURN. Private rooms only; no ranked/anti-cheat service. 
