# Roadmap

What gets built next, in order. Take the first item that is not done; each item is one PR.

## Milestone 1: the website

1. **Concept** – `/grill-with-docs` with the owner: who Everroom is for, what a café, hub and room are
   (`GLOSSARY.md`), the beliefs (`docs/beliefs.md`, a draft from Orkide), and whether to buy a domain
   (`docs/domain.md`). The name is decided (ADR 0001).
2. ~~**Stack and hosting**~~ – done: SvelteKit on Cloudflare Workers (ADR 0002), `scripts/check-q.sh` green.
3. **Look** – a design direction with `impeccable` (palette, type, shapes), deployed for the owner to see.
4. **Home page** – what Everroom is, Swedish and English, a waitlist or contact without trackers (in the Worker;
   what is stored and where, in an ADR).
5. **Privacy and terms** – plain texts that match what the site stores.

## Later
Accounts, cafés and hubs on a map, rooms where people hang out (a backend, see ADR 0002), board games in rooms,
events at real places.
