# 0014 – Real good news: open feeds, a sieve of words, and the owner picks

Date: 2026-12-26. Status: proposed (accepted when the owner merges it).

## Context
The square has a placard and a notice board for five good news (roadmap 7g). The owner wants real ones from Sweden,
fetched about once a day. Everroom has no AI, no trackers and only free tiers, and the texts belong to those who wrote them.

## Decision
- **Feeds, not pages.** Five open sources publish a feed: SVT Nyheter, Forskning.se, Extrakt, Sveriges Natur and Lund
  University. `NewsObject`, a Durable Object, asks each once a day (an alarm). It starts when the owner first opens the
  news desk and stops after 14 days without a visit. Guests' browsers never contact a source until they follow a link.
- **A sieve of fixed Swedish words suggests, the owner decides.** Tried on the real feeds on 2026-12-26, words alone
  let through things that are not good news. So nothing hangs without the owner picking it at `/newsdesk`.
- **Only a headline, the source's name and a link are shown**, never the source's summary, text or pictures. The page
  asks the owner to write the headline in their own words.
- **Made-up examples are the fallback**, marked as made up on every paper.

## What the sources say (read 2026-12-26)
- Sveriges Natur: quoting is welcome when the source is named; copying is not allowed.
- SVT, Forskning.se, Extrakt, Lund University: no terms for the feed found on the pages read. SVT's feed carries a
  copyright line. `robots.txt` lets a feed reader in at all five.
- Swedish copyright law (5 kap. 48 b §) leaves links and "very short extracts" of press publications free, but where a
  headline falls is not settled. This is our reading, not legal advice.
- Left out: WWF (its texts may not be copied without permission) and Sveriges Radio (terms of its own, and an API that
  is no longer maintained).

## Considered options
- Hanging the sieve's top five by itself: no daily work, but it would hang wrong things under a real source's name.
- A cron trigger: whether it runs on Worker Previews, where the sandbox lives, is not verified; alarms already do.
- A language model as the judge: against *No AI*.

## Consequences
- An edition hangs until the owner changes it; the reader says from which day it is.
- A new source is one line in `src/lib/news/sources.ts`, after its terms have been read and noted here.
- The owner's password has one count of wrong tries, shared with `/reports`.
