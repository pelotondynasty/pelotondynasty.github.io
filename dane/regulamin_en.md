# Rules

Version of 7 December 2026, valid from the 2027 season. Rule changes are announced by the boss (rule 13.2). If the Polish and English versions differ, the Polish version applies.

## Introduction

Peloton Dynasty is a cycling manager game based on real results: managers build teams of professional riders, and points are calculated automatically from published race results. You play on the game website and in the panel, logging in with your Discord account; Discord is used for contact, announcements and notifications.

Key principles:

- riders may be signed from the year they turn 18, so there is no hunting for 15-year-olds,
- the calendar covers all elite road races down to category 1.2/2.2 plus the top U23 races,
- points depend on the race category and on the real strength of the field (quality of the start list),
- a fixed number of entries: 8 riders in a Grand Tour, 7 in other races, plus up to 3 reserves.

**How to play in 5 minutes**

- Before the season you buy riders in the panel: your browser seals your offers in a time-lock envelope (appendix at the end), and when several managers want the same rider, you bid against each other in the panel.
- Before every major race you enter your squad in the panel (Race entries), by 12:00 Polish time on the start day. The bot reminds you on Discord if you forget.
- If you forget, the system enters your most valuable starting riders for you, but you get fewer points (80%, 60%, then 40% within a month).
- In smaller races (.2, U23) and championships you enter nothing: your best riders score automatically.
- Points are also money (1 pt = 1 C). You pay an entry fee for every rider who starts, so make sure your cash does not drop below zero.
- The team with the most points at the end of the season wins. Every season starts from zero (points, wins, jerseys), while cash and riders carry over. Champions, podiums and jersey winners of past seasons go to the palmares on the game website.

Glossary:

- **rider value:** a number calculated from the rider's points (rules 5.1, 5.3); the reserve price is based on it,
- **contract:** the amount for which a manager signed the rider (offer, auction, transfer, renewal); renewals, releases and the transfer minimum are based on it,
- **boss:** the founder and organiser of the game; makes decisions alone or with a board he appoints (rule 13).
- C (credit): money in the game; 1 point = 1 C,
- PD number: the rider's permanent number in the game database (e.g. PD00123); it decides between riders with the same name,
- reserve price: the lowest amount for which an offer on a rider can be made (rule 5.2),
- entry fee: a fee for every rider who started a race (rule 6.3),
- overdraft: the allowed drop of cash below zero, at most to –500 C (rules 4.5, 6.5),
- reserve: a rider who joins the squad in place of an entered rider who does not start (rule 9.3),
- auto entry: a squad entered by the system when the manager did not enter one; it gives fewer points (rule 9.5),
- priority: a race in which the team's points are multiplied; 5 per season (rule 10),
- field strength index (FSI): a number describing how strong a race's start list is; it determines how many points the race gives (rule 8.4),
- median: the middle value – half of the races of a category have a higher FSI, half a lower one.

Numbers marked **[K]** will be calibrated on 2026 season data and in a bot simulation before the game starts.

## 1. General principles

1.1 Anyone can join the game. Registration takes place in the off-season, on dates set by the boss.

1.2 Every point scored in a race equals 1 credit (C).

1.3 The first season is played in one league, regardless of the number of teams. Everyone starts from zero, with no riders and the same budget.

1.4 Every manager gives the team a name, a three-letter code, a country and a kit from the kit creator. The name and sponsors must be fictional: they may not be names of real teams or brands (the panel will not accept them). The kit is designed once per season and can only be changed before the next season. The name carries over to later seasons; it can be changed once, between seasons.

1.5 After the first season the board splits the teams into divisions according to the final standings. The number of divisions and the promotion and relegation rules are then set based on the number of teams. A promoted team cannot refuse promotion.

1.6 The season winner is the team with the most points in the top league. If points are equal, the number of wins (races and stages) scored for the team decides: first in WorldTour (including the prestige races), then in .Pro, .1 and .2. If still tied, a draw decides. The standings count points after priority multipliers; the cash balance does not affect the standings, only purchases.

1.7 **Game start.** The game starts with the first race in the calendar after the pre-season auctions end (January 2027). Earlier races are not scored and do not count towards rider values.

1.8 **New players in later seasons** join the lowest league. They get a budget equal to 90% of the average cash of the lowest league teams after renewals, and the first pick in the draft (rule 4.8). If several join, the registration date decides the order. You cannot join during the season.

1.9 **Abandoned team.** When a manager quits, or for 3 weeks makes no entry and does not reply to a message from the boss, the team stops scoring points and paying entry fees. Its riders keep racing and their value is calculated as normal. Only an entry, offer or raise made manually by the manager counts as activity; an auto entry does not. A holiday (rule 1.10) does not count towards the 3 weeks. After the season the team is dissolved and its riders go to the free agent list.

1.10 **Holiday.** Before leaving, a manager can report a holiday to the boss: at most 21 days per season, in one or several parts. During that time auto entries (rule 9.5) give 100% of points and do not count towards the reductions, and the team is not considered abandoned. A holiday is announced on the #decyzje-bossa channel before it starts; it cannot be reported retroactively.

1.11 **One person, one team.** Each person runs one team. Second accounts and collusion between teams are forbidden (e.g. a transfer or offer that benefits another team, an agreement not to bid for a rider). Penalty: exclusion from the game; the team is treated as abandoned (rule 1.9), and the boss reverses transactions that were part of the collusion. If the decision concerns the boss, rule 13.6 applies.

1.12 **Detecting multiple accounts.** When you log in to the panel, a hash of your internet address and browser (not the address itself) and the creation date of your Discord account are stored. The boss only sees which accounts log in from the same address; the data are deleted after 90 days. A shared address is a signal, not proof (family, dorm, workplace) – in that case the boss checks transfers and auctions between those teams.

## 2. Riders

2.1 Any road cyclist can be signed in the game, regardless of whether they have a contract and which team they ride for. The only condition is age (rule 2.2).

2.2 A rider must turn at least 18 in the calendar year. In the 2027 season riders born in 2009 or earlier are allowed.

2.3 A rider scores only in races in the game calendar (rule 7). A club amateur therefore scores only when racing in those races.

2.4 A rider's identifier in the game is his number in the Peloton Dynasty database (e.g. PD00123), not his name. The rider database is public and available on the game website. In the panel riders are chosen from a list, so the PD number decides between riders with the same name. If the same rider enters the database twice, the records are merged under the older number, and points, contract and history move to the merged record; the merge is announced on #decyzje-bossa.

2.5 A rider's situations during the season:

| Reason | Effect |
|---|---|
| Doping (suspension) | Release at no cost |
| End of career | Release at no cost |
| Other (team folds, rider released, drops to a club) | Rider stays in the squad; release on normal terms |

2.6 Changes to a rider's real team (transfers, internships, loss of contract) do not affect the game. The rider stays with the manager and his value is recalculated as normal after the season.

2.7 A retired rider's contract cannot be renewed.

## 3. Building a team

3.1 Maximum number of riders in a team:

| League | Squad limit |
|---|---|
| One league (first season) | 30 |
| Division I | 30 |
| Division II | 25 |
| Division III | 20 |

The limits in the table apply up to 40 teams. With 41–80 teams every limit is reduced by 5, and with more than 80 teams by 10 (e.g. first season with 150 teams: 20 riders). The boss announces the limit for a season after registration closes, before the free agent list is published. This way there are enough riders for everyone.

3.2 There are no rider category limits (e.g. by age or results). The constraints are the squad limit, budget, renewal limit and running costs.

3.3 Preventing rider hoarding:

- the squad place fee described in rule 6.4,
- the minimum renewal price described in rule 5.5.

3.4 **Exceeding the squad limit.** During pre-season signings the squad limit may be exceeded: offers and auctions are resolved as normal. By the first race of the season the manager must get down to the limit by releasing (rule 11.5) or transferring riders. Otherwise, before the first race the system releases the excess riders from the lowest value, at the normal release cost. During the season the limit cannot be exceeded: the system does not accept an offer or transfer over the limit, and an auction whose win would exceed the limit cannot be won – the rider goes to the next bidder. Auctions are resolved in order of end time; auctions ending at the same moment are resolved by the rider's PD number, from the lowest.

3.5 The minimum squad is 50% of the squad limit. A team that has fewer riders after the pre-season signing rounds gets the missing riders assigned at random by the tool from among the cheapest free agents, at the reserve price.

## 4. Signing riders

4.1 Before the season riders are signed in three steps: sealed bids, resolution, auction with a clock.

4.2 **Sealed bids.** By the set deadline every manager makes sealed offers on chosen riders from the free agent list. Nobody sees other offers before the resolution.

- An offer cannot be lower than the reserve price (rule 5.2).
- The number of offers cannot exceed the free squad places plus 10.
- Offers are made in the panel (Offers): you choose riders from the free agent list and enter amounts.

4.3 **Resolution.** A rider joins a team straight away if:

- only one offer was made for him, or
- the highest offer meets the clear-lead rule: A > B + C (A > 2 × B with two offers) and A − B ≥ 100 C, where A, B, C are the three highest offers.

Example: offers of 1000 C and 400 C – 1000 > 2 × 400 and the difference exceeds 100 C, so the rider goes straight to the 1000 C bidder. Offers of 1000 C and 600 C – 1000 < 2 × 600, so there is an auction. Offers of 1000, 500 and 300 C – 1000 > 500 + 300, so the rider goes straight to the 1000 C bidder.

After the resolution all offers are published with amounts and manager names.

4.4 **Auction with a clock.** The remaining riders go to an auction in the panel (Auctions):

- it starts from the highest offer from rule 4.2; only managers who made an offer can bid,
- a raise is at least 5% of the current bid, not less than 10 C; you can also pass with the Pass button, and a pass is final: the manager drops out of that auction,
- the leading bid is binding,
- the auction has a set end time, and a raise in the last 24 h moves its end by 24 h (from the current end),
- the rider goes to the leader when the others pass or time runs out,
- if the highest offers are tied, nobody leads: the first to raise leads; if nobody raises before the end, a draw announced on #decyzje-bossa picks the winner among the tied bidders.

4.5 **Overdraft.** During signings you can go down to at most –500 C. The system does not accept auction raises that would go lower. When sealed bids are resolved, a manager's offers are granted from the highest; an offer that would go below –500 C is void, and the rider passes to the next offers or to an auction. The overdraft is allowed only for the signing period. A team that has negative cash before the first race of the season (after the squad place fee for renewed riders) loses purchases from that window, starting with the last one: the rider returns to the free agent list, the team gets back the price paid but not the squad place fee, and pays a penalty of 10% of the price (min. 50 C). Purchases are reversed until cash is back to at least zero; a purchase whose price does not exceed the penalty is not reversed. If cash is still negative, the team has fewer scoring riders (rule 6.5) until it is back above zero.

4.6 After the auctions there is a second round (sealed bids + auctions) for riders who found no buyer and for the remaining free agents.

4.7 During the in-season transfer window (rule 11.1) there is also a round for signing free agents on the same terms.

The reserve price in the in-season window is 70% of the larger of two numbers: the value from the previous season, or the points from the current season extrapolated to a full year. Extrapolation: the rider's points in the current season × (number of races in the game calendar ÷ number of races already scored) [K].

4.8 **Draft.** After the season, before the free agent list is published, there is a draft of riders from the birth year that is just becoming eligible (after the 2027 season: born 2010).

- Participants: teams in the lowest league. With only one league, the bottom half of the standings.
- Each team picks one rider, from the weakest in the standings.
- A pick can be skipped.
- A drafted rider's contract is 50 C **[K]**.
- A drafted rider cannot be sold or swapped until the end of his first season after the draft; he can be released on normal terms (rule 11.5). The draft covers every rider of that birth year; the picked rider is added to the database. The boss announces the pick format before the draft.

4.9 **Off-season order.** The boss sets the date of each step.

- End of the season and last settlements.
- Contract renewals (rules 5.4–5.7); riders who are not renewed return to the free agent list.
- Draft (rule 4.8).
- Publication of rider values and the free agent list with reserve prices.
- First transfer window (rule 11.1).
- Sealed bids, resolution and auctions (rules 4.2–4.5).
- Second round of offers and auctions (rule 4.6).
- Second transfer window.
- Before the first race: reversing purchases of teams in the red (rule 4.5), getting down to the squad limit (rule 3.4), filling up to the minimum squad (rule 3.5) and the squad place fee for renewed riders (rule 6.4).

## 5. Rider value and contracts

5.1 **Rider value** in the 2027 season is the number of points he scored in the 2026 season, converted to this game's scale (rule 8). Points from priority races are counted without the multiplier. Transitional rule: values for the 2027 season are calculated without the field multiplier (multiplier 1.0), because the game calculates the field strength index (rule 8.4) only from the 2027 season. A rider not in the database who appears in results is added automatically with a value of 1 (reserve price 1 C). An offer on a rider not in the database can be made with the "Rider not in database" form in the offer window (full name, date of birth, nationality, link to a results site). The boss checks the request, including age (rule 2.2), before the window is resolved; an accepted rider enters the database with a value of 1. Every rider's minimum value is 1, even if he scored no points all season.

5.2 **The reserve price** is 70% of the rider's value, but not less than 1 C (a rider with a value of 1 costs 1 C).

5.3 From the 2029 season the value is a weighted average of the last three seasons: 60% / 30% / 10%. In the 2028 season a two-season average applies (2027: 70%, 2026: 30%), because we do not collect older data. A season in which the rider had fewer than 30 starts (each stage and each one-day race is one start; e.g. due to injury) gets half its weight, and the rest moves to the other seasons.

5.4 **Contracts are for one year.** After the season a manager can renew the contract of any of his riders, as long as he has the money (without the overdraft):

$$ renewal price = (contract + points in the season) ÷ 2 $$

"Points in the season" are all the rider's points from the whole season on the game scale (rule 8), including those scored before he was signed in the transfer window and in races he was not entered for, together with the priority bonus of the team he rode for at the time. Auto-entry reductions (rule 9.5) apply only to team points and do not reduce the rider's points in the formula.

5.5 **Minimum renewal price.** If the rider scored less than half of his contract value, the renewal price cannot be lower than the current contract. Absolute minimum: 50 C.

5.6 **Loyalty bonus.** After a renewal the rider's contract is recorded as 90% of the renewal price paid. The next renewal, release and transfer minimum are calculated from that amount. When the rider changes teams, the new contract is set as normal (offer, auction, transfer).

5.7 **Renewal limit.** At most 60% of the cash after the season **[K]** can be spent on renewals. The rest can only be spent on offers and auctions. A strong team therefore cannot keep all its stars and has to choose.

## 6. Finances

6.1 **The starting budget** is tight and equal for everyone. It is enough for 1–2 stars and a squad filled with very cheap riders, or for a wide, solid squad without a leader. The budget is 25,000 C, so the two most valuable riders (reserve price above 25,000 C) are out of reach in the first season **[K]**. The starting budget is given only once: this is a multi-season game, so all cash left after a season carries over to the next one and nothing is lost.

6.2 The main income is points scored in races (1 pt = 1 C). There are no sponsor payments or transfers of money between teams.

6.3 **The entry fee** is charged only for entered riders who actually started, in advance for the whole race:

The entry fee per rider is 0.6% of the points for a win **[K]**: in a one-day race of the race win, in a stage race of the stage win, for every stage. Examples per rider: Monument 26 C, WorldTour one-day race 14.4 C, 1.1 one-day race 4.7 C, Grand Tour stage 3.9 C (whole Grand Tour approx. 82 C), 2.1 stage 1.05 C, 2.2 stage 0.39 C. Only the team's total entry fee for the whole race is rounded. National championships, Worlds, Olympics, European and other continental championships (elite) have no entry fee; U23 Worlds and Europeans have the same entry fee as other U23 races. The rate grows with the points scale, so it does not need recalculating during calibration.

The result is rounded to whole C (0.5 up). Once divisions are introduced, the leagues pay 175% / 100% / 50% of the rates respectively.

In .2 and U23 races (no entries) the entry fee is charged for every team rider who started, including those who were not among the 3 scorers.

6.4 **Squad place fee:** 50 C per rider [K]. It is charged on every change of a rider's team (offer, auction, draft, assignment under rule 3.5, cash transfer, swap – in a swap both teams pay), always in full, regardless of the time of season. For renewed riders the fee is charged once for the whole squad after the pre-season auctions. A rider who scores more than pays for himself, while a "hoarded" one costs money.

6.5 **Negative cash.** A team in the red enters 3 riders fewer than the limit (rule 9.2), with no reserves, and in races without entries 2 of its riders score instead of 3, and 5 instead of 8 at the Worlds, Olympics and continental championships [K]. Below –500 C: at most 3 riders in entries and 1 scorer in races without entries [K]. The cash balance at the entry deadline decides (for races without entries: at 12:00 on the start day). National championships are not affected. The restriction ends from the first race after cash is back above zero. If cash is negative continuously for more than 2 months (from the day it dropped below zero; the date is shown in the game standings), the boss auctions the team's riders, from the highest contract, until cash is back at zero. The auction starts at the reserve price, any other team can bid, and the money goes to the indebted team; the decision is posted on #decyzje-bossa.

6.6 All amounts in the rules are on the points scale from rule 8 (the smallest reward is 1 pt). The overdraft is 500 C; all amounts will be checked in a season simulation before the game starts **[K]**.

## 7. Calendar and categories

7.1 The calendar covers all elite men's road races down to category 1.2/2.2 inclusive, the top U23 races, national championships and the Worlds, Olympics and Europeans. Each race's category is given in the game calendar. The calendar also includes the other continental championships (rule 8.3).

7.2 How teams take part depends on the race group:

| Group | Races | Participation |
|---|---|---|
| Prestige | 5 Monuments, 3 Grand Tours | Entries; fixed scoring without the field multiplier |
| Main | other WorldTour, .Pro, 1.1, 2.1 | Entries; scoring with the field multiplier |
| Lower | 1.2, 2.2 (without 1.2U and 2.2U) | No entries; the team's 3 best riders score automatically (by total points in the race, jerseys included; if tied, the better place in the result or GC decides) |
| U23 | Nations Cup (e.g. Tour de l'Avenir), U23 Worlds and Europeans | No entries; the team's 3 best riders |
| Championships | national; elite Worlds, Olympics, Europeans and other continental championships (road race and time trial); U23 Worlds and Europeans belong to the U23 group | No entries; national: all the team's riders score; Worlds, Olympics, Europeans: the team's 8 best riders score |

7.3 The game season runs from the first race after the pre-season auctions to the last race in November. Earlier races are not scored and do not count towards rider values. A race moved to another date counts as normal if it took place within the game season. December races do not count.

7.4 A race that is cancelled or has no published results is not scored. No entry fee is charged.

## 8. Scoring

8.1 Points for a place = base points of the category × percentage share of the place × field multiplier. The result is rounded to whole points.

8.2 **The place curve** is the same for all categories. A win is worth 6.5× as much as 10th place. From 11th place to the last scoring place, points decrease evenly to 1 pt, so every scoring place gives at least 1 pt. Points are rounded to whole numbers **[K]**:

| Place | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 … last scoring |
|---|---|---|---|---|---|---|---|---|---|---|---|
| % of points | 100 | 73 | 57 | 46 | 38 | 32 | 27 | 22 | 18 | 15.4 | evenly down to 1 pt |

Example: a .2 stage (win 65 pts, 10 places score): 65, 47, 37, 30, 25, 21, 18, 14, 12, 10. A Grand Tour stage (650 pts, 30 places score): 10th place 100 pts, 20th place 51 pts, 30th place 1 pt.

8.3 **Base points and scoring depth** **[K]**:

| Category | Win (one-day race) | Stage win | Scoring places (result and GC / stage / jerseys) |
|---|---|---|---|
| Monument | 4350 | – | 50 |
| Worlds road race / Olympics | 3900 / 3450 | – | 50 |
| Worlds / Olympics time trial | 2600 | – | 30 |
| Grand Tour | – | 650 | 50 / 30 / 10 |
| WorldTour | 2400 | 430 | 50 / 25 / 8 |
| .Pro | 1300 | 280 | 40 / 20 / 6 |
| .1 | 780 | 175 | 30 / 15 / 5 |
| .2 | 260 | 65 | 20 / 10 / 5 |
| U23 Nations Cup, U23 Worlds and Europeans | 520 | 110 | 20 / 10 / 5 |
| Elite Europeans | 1300 | – | 30 |
| Elite Europeans time trial | 650 | – | 30 |
| U23 Worlds and Europeans time trial | 260 | – | 20 |
| Other continental championships | 430 (time trial 215) | – | 20 |
| National championships | by the country ranking (rule 8.4) | – | 10, 5 or 3 |

The other continental championships (Asia, Africa, the Americas, Oceania) are treated like the Europeans: no entries and no entry fee, fixed scoring without the field multiplier, the team's 8 best riders score.

8.4 **The field multiplier** applies to all races except the prestige races and the Worlds, Olympics and Europeans (these have fixed scoring). The game calculates the **field strength index (FSI)** itself, from the values of the riders at the start: a weighted sum of the values of the 50 most valuable starters (places 1–10 in this ranking ×1, 11–25 ×0.6, 26–50 ×0.3). One index per race, shared by all stages and classifications. The reference is the median FSI of scored races of the same category in the current season. Until a category has 3 scored races, starting values [K] apply, announced before the game starts:

$$ m = min(1.4; max(0.7; √(FSI ÷ category median FSI))) $$

A change of the median during the season does not change races already scored. The FSI uses the value list announced at the start of the season, unchanged all season; a rider added to the database during the season has a value of 1 in it.

National championships do not use the field strength index. Their scoring depends on the country's place in the country ranking: the average points of the country's 10 best riders (missing riders count as 0), from the previous season's races only, without any championships. In the 2027 season the ranking is based on 2026 results converted to the game scale. The ranking is announced at the start of the season and does not change during it. The other places follow the curve from rule 8.2.

| Country ranking place | Champion (road race) | Champion (time trial) | Scoring places |
|---|---|---|---|
| 1–5 | 100 | 50 | 10 |
| 6–10 | 90 | 45 | 10 |
| 11–15 | 80 | 40 | 10 |
| 16–20 | 70 | 35 | 10 |
| 21–25 | 60 | 30 | 5 |
| 26–30 | 50 | 25 | 5 |
| 31–35 | 40 | 20 | 5 |
| 36–40 | 30 | 15 | 5 |
| 41–45 | 20 | 10 | 3 |
| 46–50 | 10 | 5 | 3 |
| 51 and below | 6-4-2 | 3-2-1 | 3 |

When the field strength index cannot be calculated (no list of starters), the boss sets the multiplier manually within the allowed range, and the decision is posted on #decyzje-bossa.

8.5 **The general classification of a stage race** depends on the number of stages n (a prologue counts as a stage):

$$ GC win = stage win × (2 + 0.5 · n) $$

Example: 5 stages give 4.5× a stage, 8 stages 6×, a Grand Tour (21) 12.5×. A Grand Tour GC is worth 8125 pts and a Monument 4350. The GC of an 8-day WorldTour race (2580 pts) is worth more than a WorldTour one-day race (2400).

In the formula n is the number of stages actually raced. Stages cancelled or neutralised without results do not count.

8.6 **Jerseys and extras**:

- final points and mountains classifications: 20% of the points for the GC win; top 10 score in a Grand Tour, top 8 in WorldTour, top 6 in .Pro, top 5 in .1, .2 and U23 (places by the curve from rule 8.2, every scorer gets at least 1 pt),
- final youth classification: 10% of the GC points (winner only),
- leading the GC: 5% of the stage win points for every stage after which the rider leads the general classification; leading other classifications during the race does not score,
- team time trial: half as many teams score as places on a normal stage, but at least 5 (Grand Tour 15, WorldTour 12, .Pro 10, .1 7, .2 5); every rider of the team who finished the stage gets 25% of the points for the team's place, at least 1 pt (for each rider separately, also when several ride for the same real team).

8.7 Points from priority races (rule 10) are multiplied only after they are calculated under rules 8.1–8.6.

## 9. Race entries

9.1 Entries apply to prestige and main races (rule 7.2). Every manager checks the start list himself, in any source; the game does not provide it. You can enter any rider from your own squad. If he does not start, nothing happens: no entry fee is paid for him, and his place is taken by a reserve (rule 9.3).

9.2 The entry limit is fixed: 8 riders in a Grand Tour, 7 in other races, regardless of the real teams' limits. The limit applies to the player's whole team, regardless of how many real teams its riders ride for. Only riders within the limit score (including reserves who replaced non-starters).

9.3 **Reserves:** up to 3 riders in a set order. If an entered rider does not start, his place is taken by the first reserve who started.

9.4 **Deadline:** the start day of the race (for a stage race: the day of stage 1), 12:00 Polish time. The deadline is the same for all races, regardless of the start time. An entry made after the deadline is void, even if the race has not started yet.

9.5 **Auto entry:** when a manager does not enter a squad, the system enters his starting riders from the highest value (up to the limit), and the team gets 80% of the points at the first auto entry in a calendar month, 60% at the second and 40% at every further one. The entry fee is charged in full.

9.6 **Correction by the boss:** in special circumstances (panel failure, tool error) the boss can manually add or correct an entry without a penalty. Every correction is posted on #decyzje-bossa with the reason.

9.7 A rider races in only one race on a given day, so overlapping races need no extra rules.

9.8 **Automatic mode for a race.** If the start list was not available or complete at least 24 h before the entry deadline, the boss can switch the race to automatic mode. Then:

- entries made by players apply as normal,
- for players without an entry the system enters riders as in rule 9.5, but without a penalty (100% of points) and without counting towards the limit from rule 9.5,
- the switch is posted on #decyzje-bossa.

Any manager can report to the boss that a start list is suspicious: it appeared later than 24 h before the deadline, a team has fewer riders than the limit, or invited teams are missing. The boss decides on the mode.

9.9 Entries are public: they are made in the panel (Race entries), by choosing riders for the squad and the reserves (the order of reserves matters) and, optionally, a priority. All logged-in managers can see other teams' entries on the race page in the panel. An entry can be changed until the deadline; the last one saved before the deadline counts, and the save time on the server is the proof. After the deadline an entry cannot be changed. The priority is marked in the same entry as the squad; in races without squad entries (rule 10.2) only the priority is entered.

## 10. Priority races

10.1 Every team chooses 5 priority races per season:

- at most 1 Grand Tour,
- at most 2 other WorldTour races (Monuments included),
- the rest from the .Pro, .1, .2 or U23 categories.

10.2 A priority is entered together with the squad, before the deadline from rule 9.4. For races without entries (.2, U23) the priority is entered by the same deadline.

10.3 The lower the category, the higher the multiplier **[K]**:

| Category | Multiplier |
|---|---|
| Grand Tour | ×1.35 |
| WorldTour, Monument | ×1.5 |
| .Pro | ×1.8 |
| .1 | ×2.2 |
| .2, U23 | ×3.0 |

10.4 The priority bonus increases the team's income, but does not raise rider values (rule 5.1).

10.5 Elite championships (national, Worlds, Olympics, Europeans and other continental) cannot be priority races. U23 Worlds and Europeans belong to the U23 group, so a priority is allowed for them.

10.6 A priority race that was cancelled or not scored (rule 7.4) does not use up the priority, and the team can choose another. A priority entered for a race that took place is used up, even if none of the team's riders started.

## 11. Transfers and releases

11.1 There is one transfer window during the season, after the Giro d'Italia ends. Between seasons there are two windows: before the round of offers for free agents and after the auctions. The boss sets the dates.

11.2 Types of transfers between managers:

- **rider for cash:** at least 75% of the contract value; new contract = transfer amount,
- **rider for rider:** only 1 for 1, and the values of both riders (rule 5.1, not contracts) may differ by at most 10% of the higher value; contracts do not change.

A transfer is reported on the #transfery channel: the seller states the rider, the amount (or the rider in exchange) and the buying team, and the buyer replies "akceptuję" (I accept). The boss checks the rules with the tool and announces the transfer. Without the acceptance of both sides there is no transfer.

11.3 A rider can change teams at most twice in a season and cannot return to a team he has already been with in the same season. A release counts as a change of team. A rider can be released at any time, also outside the window. The return ban also applies to a released rider: the team that released him cannot sign him again in that season.

11.4 At most 1 transfer can be made between the same two managers in one transfer window. The boss can block a transfer that looks like a transfer of money between teams; the decision with reasons is posted on #decyzje-bossa.

11.5 **A release** costs 10% of the contract, not less than 50 C. A rider suspended for doping and a rider who retired (rule 2.5) are released at no cost, at the manager's request made from the day the suspension or retirement is announced.

11.6 During the transfer window there is also a round for signing free agents (rule 4.7).

## 12. Scoring races and tools

12.1 Results, start lists and race categories come from publicly available cycling results services. If published results contain an error, the corrected result applies. If sources give different results, the race organiser's official communiqué decides; without one, the boss decides and announces the decision on #decyzje-bossa.

12.2 The cycle of one race:

- The start list appears; every manager checks it himself (rule 9.1).
- Managers make entries and an optional priority by the deadline from rule 9.4.
- After the race the boss uploads the results pages in the panel (one-day race: the result; stage race: every stage), and the automation scores the race.
- The script reads the results and category, calculates the field strength index, checks who started, adds reserves, calculates points, multipliers and entry fees.
- The result is saved in the database, and the tool posts a ready message with a table on the game's Discord server.

12.3 The boss saves results pages with a browser bookmarklet or a normal page save (Ctrl+S). The script reads both kinds of files the same way.

Stage races are scored after they finish, from the pages of all stages. The last stage page also contains the final classifications. The boss may additionally publish previews after stages, without financial effect.

If published results are incomplete (e.g. top 10 only), scoring is held for at most 7 days. After that only the published places get points.

12.4 Results are final 48 h after publication. Before that any manager can report an error. Disqualifications announced within those 48 h are recalculated, so riders move up. Later changes, including doping detected afterwards, do not change points.

12.5 **Tools.** The game website (pelotondynasty.github.io) shows the standings, calendar, results, riders and rules, in Polish and English. The panel (panel.pelotondynasty.workers.dev) is used to create a team and for offers, auctions and race entries; you log in with Discord. Discord is used for contact, announcements, transfers (rule 11.2) and notifications: entry reminders and "you were outbid" messages. Scoring is done by an automated job on GitHub from code anyone can inspect; the panel database is backed up daily.

## 13. Board and rule changes

13.1 The board is formed by the head boss (the game's founder). He can appoint additional board members at any time.

13.2 The rules are changed by the head boss, who announces the change on Discord at least 7 days before it takes effect. During the season only in case of imprecise wording or unforeseen situations. Every player can submit comments on the rules; the boss considers them and replies publicly. Changes never apply retroactively: they do not change scored races or completed transactions.

13.3 Matters not covered by the rules are decided by the head boss. Every such decision is posted on #decyzje-bossa with reasons.

13.4 Numbers marked **[K]** can be changed after calibration before the game starts without a vote. After the season starts, rule 13.2 applies.

13.5 A player who insults others, spams, threatens or cheats gets a warning on #decyzje-bossa with reasons. After the third warning within 3 months the head boss can exclude him; an exclusion also requires reasons on #decyzje-bossa, and the team is treated as abandoned (rule 1.9).

13.6 **Matters concerning the boss's team.** When a decision concerns only the boss's team or a dispute involving it (e.g. a correction of his entry, a block of his transfer), the players decide in a vote on #decyzje-bossa: every team except the boss's team has one vote (reaction ✅ for, ❌ against), and a simple majority of votes cast within 48 h decides. Decisions that affect all teams equally (e.g. automatic mode for a race, a manual field multiplier) are made by the boss. If the vote is tied or nobody votes, the rules apply without exception (e.g. an auto entry with a reduction).

## 14. Fairness and transparency

14.1 The boss plays by the same rules as the other managers and may not have an information advantage. Every player can check this for himself thanks to the rules below.

14.2 **Sealed bids: closed envelopes.** Nobody, the boss included, sees offers before the deadline.

- Your browser seals your offers in a time-lock envelope in the panel, before sending them to the server. The key to open the envelope is released only at the deadline by the drand network (run by many independent institutions), so nobody can read it earlier – not the boss and not the server.
- The manager's last envelope sent before the deadline counts; a new one replaces the previous one.
- After the deadline the automation opens all envelopes at once and resolves the offers. The envelopes and their contents go to the game's public repository, so anyone can open them and check that nothing was changed.
- An envelope that cannot be opened or read means that all offers in it are void.

14.3 **Race entries.** Entries are public to all managers in the panel (rule 9.9), so the boss has no information advantage here. Team squads are public, and an entry is only a choice among known riders.

14.4 **Scoring.** The boss keeps the saved results pages he scored from and shares them on a player's request. The scoring script is public, so anyone can run it on the same files and get the same result.

14.5 **Log.** The #decyzje-bossa channel (read-only) contains every decision of the boss: entry corrections, automatic mode for races, manual multipliers, transfer blocks, dispute decisions and rule changes.

14.6 **Time records.** The panel records the server time of every entry, envelope and raise. After the deadline they cannot be changed or deleted.

## 15. Statistics and awards

15.1 The game keeps a hall of fame: season champions, records (most expensive transfer, most points in a season, best buy of the season by points per price, biggest flop) and the history of all transactions.

15.2 The "Talent scout" title goes to the manager of the rider bought at the reserve price who scored the most points in the season. The title is honorary, without a financial reward.

15.3 **Game leader jerseys** (honorary, without a financial reward; calculated automatically at every website update):

| Jersey | Who wears it |
|---|---|
| Yellow – leader | the team leading the season standings |
| Green – leader of the month | the team with the most points in the current calendar month (until it has results – in the last month with results) |
| Polka dots – jersey king | the team that won the most jerseys in stage races: wins of the final general, points and mountains classifications; a jersey counts for the team that entered that rider in the race; if tied, points in the standings decide |
| White – bargain hunter | the team with the most points per 1 C spent on contracts this season (all contracts signed since the end of the previous season count, renewals included, also for riders already sold or released) |

Jerseys always refer to the current season. After the season, the champion (yellow), the winners of every month (green), the jersey king and the bargain hunter go to the palmares.

## Appendix: numbers to calibrate

To be calibrated on 2026 data **[K]**: starting budget (6.1), place curve (8.2), base points (8.3), priority multipliers (10.3).

## Appendix: offer envelopes in the panel – player guide

The envelope makes sure that before the deadline nobody, the boss included, sees your offers, and after the deadline they can no longer be changed or hidden. It opens by itself at the set time.

**What you do:**

- In the panel, open Offers while the window is open.
- Next to the chosen riders, type an amount and press Enter – the rider goes to your cart. Riders you cannot afford are shown in red.
- In the cart, check your offers and click "Seal and send offers".

**Frequently asked questions**

| Question | Answer |
|---|---|
| I changed my mind before the deadline | Change your cart and send the offers again. The last envelope before the deadline counts. |
| I want to withdraw all offers | Send an empty cart before the deadline. |
| Can the boss peek at the offers? | No. Envelopes can only be opened at the deadline, and then for everyone at once. |
| Can I check the others? | Yes. After the deadline the envelopes and their contents are in the game's public repository, together with the resolution result. |

Envelopes apply only to sealed bids (before the season, in the second round and in the transfer window). Race entries and auction raises are recorded openly by the panel, with the time.
