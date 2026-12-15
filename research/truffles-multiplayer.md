# Truffle Wood multiplayer: free options (researched Dec 15)
- **Fastest free path:** Trystero (serverless WebRTC; signalling over public Nostr/MQTT relays, no account, no server). One player's browser is the host and runs sim.js; others send intents ("pick truffle 42").
- **Fallback if connections fail** (strict NATs, flaky relays): tiny `ws` relay on the owner's PC behind a free Cloudflare Tunnel (~30 lines of Node), or PartyServer on Cloudflare's free Durable Objects plan (100k requests/day ≈ 9 h of 4-player play/day).
- Avoid: Render free tier (sleeps after 15 min), Firebase/Supabase realtime (poor at 10–15 Hz).
- **Sync:** player transforms 10–15 Hz with ~100 ms interpolation; truffle picks as events by id; pig workers as low-rate snapshots; full snapshot on join. Shared coin pool (co-op).
- **Main risk:** WebRTC without TURN fails on some carrier/symmetric NATs; test on home Wi-Fi + phone hotspot.
- Sources: developers.cloudflare.com/durable-objects/platform/pricing · github.com/dmotz/trystero · render.com/docs/free · docs.partykit.io/guides/deploy-to-cloudflare
