# Iron Clash Arena
Original 3D browser fighting game — World Circuit graphics revision. Eight fighters, three stages, keyboard/touch/gamepad, CPU, local two-player and private WebRTC.
## Run
Serve the directory through a local HTTP server (e.g. `npx serve .`). Production: https://iron-clash-arena.vercel.app. Vercel static deployment; no secrets needed.
## Source
`game.js`: fixed-step combat and networking. `graphics.js`: Three.js rendering, PBR materials, procedural anatomy, shadow quality settings, optional GLB animation loader. `config.js`: roster and asset settings.
## Character assets
Default fighters are original procedural models. No third-party character model is bundled. To add a licensed GLB, put it in assets/, set fighter.model in config.js and provide clips named idle, walk, punch, kick, heavy, special, guard, hit, knockout. Optional rotation in radians. A missing or failed model/animation falls back to the procedural fighter. Verify model and motion licensing before publication. No motion-capture assets included.
## Network limitations
PeerJS public signalling and WebRTC; NAT/firewalls can block connections without TURN. Host authoritative but not cheat-resistant. Online matches need real two-device testing. The public site loads pinned Three.js and PeerJS CDN modules.
## Controls
P1 A/D, Q/E sidestep, W jump, S guard, F/G/H attack, R special. P2 arrows, I/O sidestep, J/K/L attacks, U special. Gamepad standard mapping: D-pad/stick move, south jump, west punch, east kick, north heavy, left shoulder guard, right shoulder special. Touch is P1 only.
