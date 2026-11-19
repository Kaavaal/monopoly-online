---
status: Confirmed
owner: "Kaavaal"
reviewers: []
updated_at: "2026-11-19"
feature_size: S   # stated by the owner; sdlc:classify-size not run yet
stage: "01"
depth: easy
ticket: ""
value_score:
  rice: 26
  state: confirmed
  confirmed_at: "2026-11-19"
feasibility_state: confirmed
---

# Idea Brief — rooms

## 1. Raw idea

> Players of monopoly-online gather in a game room before playing. A player creates a room, other players join
> it and can leave it; a room holds at most 8 players and a player is in at most one room at a time. Rooms are a
> prerequisite of trade offers (branch docs/trade-offers-spec, docs/features/trade-offers/: PRD §1, ADR-0004,
> sad §5 table of what trades needs from lobby). Keep it small, size S.

## 2. Problem

The product has players and title deeds but no notion of who plays with whom. Every player and every title deed
is shared by the whole product, so nothing can be limited to "the players at this table". Trade offers are
specified and cut into tasks, but their PRD lists rooms as a prerequisite: an offer is only possible between two
players of the same room, and the per-player limits in that PRD hold only if a player is in at most one room at a
time (trade-offers ADR-0004). Until rooms exist, trade offers cannot be built on real rules.

## 3. Users

- players of one game sitting together: up to 8 per room, the same cap as the 8 tokens a player can pick
- the trade-offers feature, the first consumer: it asks whether two players are in the same room and relies on
  the one-room rule (trade-offers SAD §5)
- frequency: the product has no live players yet (trade-offers PRD §1); every future trial game starts with
  players gathering in a room

## 4. Why now

No incident or deadline. Trade offers are next in the order of work and are blocked on this feature; turns,
rent and money accounts will need the same grouping later. Doing rooms first, and small, unblocks that chain.

## 5. Out of scope

- proving who sends a request (the player secret of trade-offers ADR-0003): a request names the player; that
  anyone can move any player in or out of a room is a known gap until the secret lands as its own prerequisite
- a host or any special role for the creator: after creating a room the creator is its first member, nothing more
- removing empty rooms: a room stays when its last player leaves (cleanup is an open question, §15)
- invite codes, private or hidden rooms, room names or settings
- starting a game, locking a room, turns, the board of a room
- tying title deeds to a room and the bootstrap room: owned by trade-offers' staged storage changes
- one token per room: two players with the same token may share a room (Approach C parked, §14)
- moving a player between rooms in one step: joining while in another room is refused (§9)

## 6. Competitive analysis

| # | Product · URL | Features | Value per feature (1-5) | Gap |
|---|---|---|---|---|
| 1 | Board Game Arena · [faq](https://boardgamearena.com/faq), [forum](https://forum.boardgamearena.com/viewtopic.php?p=54294) | create table, invite, restrict access, leave before start; creator can leave and another player takes charge | create 5 · invite 4 · restrict 3 · leave 4 | no cap tied to the game's pieces; tables carry a "who's in charge" role we do not need |
| 2 | Tabletopia · [help](https://help.tabletopia.com/?p=1309) | room shared by link or 6-digit code | link 4 · code 4 | joining needs a code; without a client we have nothing to share it through |
| 3 | Rumble Avenue · [moddb](https://www.moddb.com/games/rumble-avenue) | create/join rooms, invite by room code, empty seats filled by bots | rooms 4 · code 4 · bots 3 | bots out of scope; code again assumes a client |
| 4 | Rento · [App Store](https://apps.apple.com/app/id1231737310) | up to 8 players, private games with custom rules | 8-seat cap 4 · private 3 · rules 2 | custom rules per room add settings we do not have |
| 5 | Real Estate Royale (Roblox) · [devforum](https://devforum.roblox.com/t/real-estate-royale-gameplay-guide/3048300) | lobbies of 2–6, host can make lobby private | cap 3 · host 3 · private 3 | host role and privacy are features for a public player base |

Footnotes: all rows 2026-11-19; rows 1, 2 — query "Board Game Arena create table invite players leave table"
and "online property trading board game private room max players join link lobby"; rows 3–5 — the second query.

Common gap: every product adds a host, codes or privacy on top of the bare room. None of these pays off before
the product has a client and live players; the bare "create, join, leave, cap" core is what all of them share.

## 7. Strategic approaches

### Approach A — Create, Join, Leave
- **Thesis**: a room is a group of up to 8 players; a player creates one, others join and leave, and a player is
  in at most one room at a time.
- **For whom**: players gathering for a trial game; trade offers as the first consumer.
- **Outcome metric**: requirements on lobby from trade-offers SAD §5 met by lobby: 0 → 2 of 3 (same-room
  check and one-room rule; the player secret stays a separate prerequisite).
- **Key trade-off**: no host, no codes, empty rooms stay around.
- **Effort signal**: S
- **Recommended?** ●

### Approach B — Table with Code and Host
- **Thesis**: a room has an invite code, a host who starts the game and closes the room on leaving.
- **For whom**: groups of friends on a future client.
- **Outcome metric**: share of trial games gathered by code without help: n/a → 100%.
- **Key trade-off**: lobby-game feel at the cost of size M and a role that contradicts "empty stays, no host".
- **Effort signal**: M
- **Recommended?** ◯

### Approach C — Table with Tokens
- **Thesis**: Approach A plus one token per room: a player whose token is taken cannot join.
- **For whom**: players expecting the physical table, where each token exists once.
- **Outcome metric**: rooms with a token clash: possible → 0.
- **Key trade-off**: closer to the real game, but a player must edit their profile to change token before joining.
- **Effort signal**: S (slightly above A)
- **Recommended?** ◯

## 8. Multi-perspective feedback

### Engineer
- A: smallest surface; the risks are concurrency on the cap and the one-room rule, not size
- B: codes, host handover and a game-start state widen the integration surface for no current consumer
- C: one more rule checked at join; the clash rule then also binds a player who changes token while seated
- all: without a proof of who is acting, every rule protects data shape, not players

### Executive
- A: cheapest way to unblock trade offers, which are already specified and cut into tasks
- B: investment in polish before any player exists; opportunity cost against trade offers and turns
- C: small extra, but no measured need: nobody has played a trial game yet

### UX-researcher
- A: understandable in one sentence; leaving explicitly before joining elsewhere is one extra step
- B: familiar from game lobbies, but a host leaving and closing the room surprises the others
- C: matches the board-game mental model; a refused join "because of your token" needs a clear reason

### Synthesis matrix
|         | Engineer | Executive | UX |
|---------|:--------:|:---------:|:--:|
| App. A  | + fewest rules, cap race only | + unblocks trades at lowest cost | 0 plain, but explicit leave needed |
| App. B  | − wider surface, no consumer yet | − polish before any players | 0 familiar, host exit surprises |
| App. C  | 0 one more join-time rule | 0 small gain, unmeasured need | + matches tokens on real table |

## 9. Trade-offs and edge cases

### Trade-offs per approach
| Approach | Pros | Cons |
|---|---|---|
| A | smallest, exactly the owner's rules, unblocks trade offers | duplicate tokens possible, empty rooms accumulate |
| B | closest to known lobbies, ready for a client | size M, host role contradicts the confirmed "no host" |
| C | faithful to the physical game | extra refusal, tighter coupling to the player profile |

### Edge cases
- joining a full room (8 members) is refused; the 9th never gets in, even when two join at once
- joining or creating while already in another room is refused; the player leaves first (owner's decision)
- joining a room one is already in is refused, not counted twice
- leaving a room one is not in is refused
- the last player leaves: the room stays, empty, and can be joined again
- an unknown player or an unknown room is refused as "does not exist"
- a player who is in a room is deleted: they must not stay counted as a member (rule set at write-prd, §15)
- leaving and rejoining the same room works; time in a room is not tracked

## 10. Risks

- **Top: the one-room rule breaks silently.** Two requests for one player (join X, join Y) arrive at once and
  both pass the check, so the player ends up in two rooms. Trade offers cannot detect it (ADR-0004, negative
  consequences): the one-pending-offer limit, both offer lists and the balance are then quietly wrong. It shows
  as a player who sees offers from a table they are not at, not as an error. The same race lets a 9th player into
  a room at 7/8.
- deleted players stay members and take a seat in a room that then cannot reach 8
- trade-offers' staged storage changes already sketch a minimal rooms store and a bootstrap room; if this feature
  shapes rooms differently, one of the two plans breaks at promotion
- anyone can move any player between rooms until the player secret exists (§5); an empty room is not a target,
  a full one can be blocked by seating others
- empty rooms pile up with no cleanup rule

## 11. RICE — Claude proposed

- **Reach (R)**: 16 players per quarter — assumption: two trial games per quarter × 8 seats (§3); the product
  has no live players
- **Impact (I)**: 2 — high: no game and no trade offer can happen outside a room (§2; Executive, §8)
- **Confidence (C)**: 0.8 — the scope is clear and every rule was set by the owner; 3 open questions remain (§15)
- **Effort (E)**: 1 person-week — effort signal S (§7)
- **RICE = 16 × 2 × 0.8 / 1 ≈ 26**
- **State**: confirmed (2026-11-19)

## 12. Feasibility — Claude proposed

- [☑] **Tech**: same shape as the shipped lobby player feature (`src/lobby`, players with a lobby api that
  board already calls to check an owner); rooms add one more group to that context
- [☑] **Skills**: the team shipped player CRUD and property CRUD in this repo, including a rule across two
  contexts (a deed's owner must be a known player)
- [☑] **Time**: LOG.md: player CRUD went green in 4.6 min, property CRUD in 1.9 min of agent work; rooms are of
  the same order plus two invariants
- **State**: confirmed (2026-11-19)

## 13. Recommendation

**Selected: Approach A — Create, Join, Leave.** It is exactly the owner's rule set and nothing more, which is
what "keep it small, size S" asks for. RICE is about 26 (§11): small reach, but high impact at one person-week,
because every later feature needs a room. Feasibility is 3/3 confirmed (§12): the lobby player feature is the
template. The Engineer cell for A is "+ fewest rules, cap race only" (§8), while B is "− wider surface, no
consumer yet". The competitive gap (§6) is that every product layers a host, codes or privacy on the bare room,
and none of that pays off before the product has a client and live players.

**Locked-in pointer**: write-prd specifies create, join and leave for a room of at most 8 players, at most one
room per player with joining elsewhere refused, empty rooms kept, no host; and the same-room check trade offers
need from lobby. The concurrency of the cap and of the one-room rule is a stated requirement, not a detail.

## 14. Parked & rejected approaches

| # | Approach | Status | Reason | Revisit trigger |
|---|---|:---:|---|---|
| B | Table with Code and Host | parked | size M; host closing the room contradicts the confirmed "empty stays, no host"; no client to share a code | a client exists and trial games need inviting strangers or friends by link |
| C | Table with Tokens | parked | no measured need yet; adds a refusal tied to the player profile | a trial game shows token clashes confuse players, or turns need a token to be unique on the board |
| - | Auto-move on join | rejected | silently leaving a table mid-game breaks trade offers (player left the room) and, without the player secret, anyone could trigger it | - |

## 15. Open questions

- [ ] What happens to a member whose player is deleted: removed from the room, or deleting a seated player
  refused? — owner: Kaavaal, due: write-prd
- [ ] Reconcile with trade-offers' staged storage changes (minimal rooms store, bootstrap room): which feature
  owns the rooms store shape, and is the bootstrap room a regular empty room? — owner: Kaavaal, due:
  architecture-design
- [ ] Cleanup of empty rooms: never, or later by age? — owner: Kaavaal, due: revisit after the first trial games
- [ ] Pending glossary terms for CONTEXT.md (fix-term not run in this pass): room (reuse the trade-offers
  definition), room member, full room, empty room — owner: Kaavaal, due: before write-prd (it requires
  CONTEXT.md)

## Related

- trade-offers on branch `docs/trade-offers-spec`: `docs/features/trade-offers/PRD.md` §1,
  `adr/0003-identify-the-acting-player-by-a-lobby-issued-secret.md`, `adr/0004-one-room-per-player.md`,
  `sad.md` §5, `CONTEXT.md` (term "room")
- [ARCHITECTURE.md](../../../ARCHITECTURE.md), [board-property.md](../board-property.md)

## DoD self-check

- [x] 15 sections present
- [x] No anti-pattern terms (Postgres/Redis/etc.)
- [x] Length ≤ 5 pages (~2200 words)
- [x] Frontmatter status: Confirmed
- [x] RICE confirmed (state: confirmed)
- [x] Feasibility confirmed (state: confirmed)
- [x] Recommendation present with rationale citing 4 upstream sections (§6, §8, §11, §12)
