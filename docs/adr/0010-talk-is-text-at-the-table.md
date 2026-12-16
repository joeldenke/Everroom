# 0010 – Talk is text at the table; no voice

Date: 2026-12-16. Status: proposed (a design pass without the owner; accepted when the owner answers the open
questions in its PR). Sharpens ADR 0005 on where a table's last lines live.

## Context
The owner asked how guests can talk with each other and then play together. The spec already says that talk is text
at a table, that the rest of the room gets gestures only, and that there is no voice in the first version. Talking
needs an account, 18 and over. ADR 0005 keeps a table's latest twenty lines "in memory only" so they can go with a
report. A room object that uses the WebSocket hibernation API loses its memory when it hibernates, and it can
hibernate within seconds whenever a room goes quiet. Lines kept in plain memory would then be gone exactly when a
guest reports something. The free tier counts each incoming WebSocket message as 1/20 of a request. The 100,000
requests a day are shared by every room.

## Decision
- **Text, only at a table**, as the spec says. A room, the square and benches get gestures; nothing there carries
  words. No private messages between strangers.
- **No voice**, not in the first version and not on the roadmap until it can be made safe. A voice line cannot be
  checked by a word filter, and it cannot go with a report without recording everyone, which privacy first rules
  out. Hosts cannot hear what they were not there for. Voice would also need relays (TURN), and these go beyond the
  free tier's allowance as soon as a room is busy. And voice tends to make a room loud (belief 1). Text at a table
  is calm, quick to read on a phone, and reportable with its context.
- **The last lines live in the connections, not on disk.** Each seated guest's connection carries the latest twenty
  lines of its table that *this guest* saw, in the hibernation API's per-connection attachment (at most 16 KB, so a
  line is at most 200 characters). The lines survive hibernation, they leave with the guest when they stand up or
  disconnect, and they are never written to storage. A report takes the lines from the reporter's own connection.
  This is exactly what the reporter saw: lines from blocked guests were never sent to them.
- **Kind phrases** (*Hi*, *Your turn*, *Well played*, *One more?*, *Thanks for the game*, *I have to go, bye*) are a
  fixed list sent as keys. Each guest sees them in their own language. Like gestures they carry no free text, so
  they need no account (open question 3 in the PR).
- **Every line passes the room object**, which checks length, pace (one line a second, five in ten seconds), the
  word list and blocks before it sends the line to the others at the table. A line that fails is not sent, and its
  writer is told why. Nothing is dropped silently.

## Consequences
- Talk costs one incoming message per line, so even a busy table stays far inside the free tier (spec, *Free-tier
  budget*).
- The report path reads the attachment, not a table buffer. A table has no shared buffer to keep or clear.
- Voice stays under *Later* on the roadmap, behind its own ADR on safety (how it is moderated without recording) and
  cost.
- Accounts (a name, a sign-in, 18 and over) get their own ADR in the accounts item, as the spec says.
