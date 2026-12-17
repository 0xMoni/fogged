# Where Fogged's rules come from

Fogged never asks an AI model whether you get a refund. The decision is made by `api/src/rules/evaluate.ts`, a plain function built from IRCTC's published refund rules. Every verdict lists the clauses it used, quoted word for word in `api/src/rules/clauses.ts`.

**Source:** *Refund Rules and TDR Filing w.e.f. 12-NOVEMBER-2015*. Authority: Railway Board letter No. TCII/2003/2015/Refund Policy/1 dated 06-Nov-2015; Gazette of India notification dated 04-Nov-2015. Published by IRCTC at
<https://contents.irctc.co.in/en/REFUND%20RULES%20wef%2012-Nov-15.pdf>.
The copy we used includes the newer Vande Bharat Sleeper and Amrit Bharat II clauses, so it is a current edition.

| Situation | Fogged's answer | Clauses |
|---|---|---|
| Train **more than** 3h late at the boarding station, passenger not travelling, e-ticket (CNF / RAC / WL / partial) | Full fare. File a TDR **before the train actually departs**. | 6, 6(a), 13(5) |
| Same, counter (i-)ticket | Full fare. Surrender at the counter before actual departure. | 6, 6(b) |
| Same, Tatkal | Full fare (Tatkal late-running follows clause 6). | 11(d) → 6 |
| Exactly 3h late or less | The fog rule doesn't apply. Normal cancellation charges, which Fogged doesn't calculate. | 6 |
| Train already left the boarding station | No late-running refund. | 6(c), 13(5) |
| Train cancelled, e-ticket | Automatic refund. Do nothing. | 5(a) |
| Train cancelled, i-ticket | Counter, within 72h of scheduled departure. | 5(b) |
| Train diverted (three kinds) | File a TDR within 72h of scheduled departure. | 14 |
| Fully wait-listed e-ticket after charting | Automatic refund minus clerkage. | 4(a) |
| Premium Special Train | **Unsure.** The rules don't cover late running, so Fogged says so. | 12 |

## Known limits
- Fogged doesn't calculate normal cancellation charges. Those slabs were revised in 2026, and getting them wrong would cost people money.
- The IRCTC convenience fee and payment gateway charges are not part of the "fare" in clause 6.
- There is no official public train-running API. The passenger enters the delay from NTES, 139 or the station display.
- A March 2026 change removed TDR filing for some online refunds (e.g. cancelled trains, which were already automatic). The late-running rule (clause 6 / 13(5)) still requires a TDR before actual departure in IRCTC's published rules and TDR reasons list. **Re-check before each release.**
