import type { ClauseRef } from "./types.js";

// Quoted from IRCTC "Refund Rules and TDR Filing w.e.f. 12-Nov-2015". See docs/rules-source.md
export const SOURCE_URL = "https://contents.irctc.co.in/en/REFUND%20RULES%20wef%2012-Nov-15.pdf";

export const CLAUSES = {
  late6: {
    id: "6",
    title: "Train Running More than Three hours Late and passenger not travelled",
    quote:
      "No cancellation charge or clerkage shall be levied and full fare shall be refunded to all passengers holding reserved, RAC and wait-listed tickets, if the journey is not undertaken due to late running of the train by more than three hours of the scheduled departure of the train from the station commencing journey",
  },
  late6a: {
    id: "6(a)",
    title: "e-ticket: TDR before actual departure",
    quote: "In case of e-ticket, the TDR is filed online before the actual departure of the train for availing full refund.",
  },
  late6b: {
    id: "6(b)",
    title: "i-ticket: surrender before actual departure",
    quote: "In case of i-ticket, the ticket surrendered upto the actual departure of the train.",
  },
  late6c: {
    id: "6(c)",
    title: "Nothing after actual departure",
    quote:
      "In case the ticket is cancelled or surrendered or if the request for refund of fare is filed online after the actual departure of train. No refund of fare shall be admissible.",
  },
  late13_5: {
    id: "13(5)",
    title: "Late-running TDR after departure",
    quote:
      "No refund will be granted in case of train running more than three hours late if TDR is filled with this reason after actual departure of the train.",
  },
  tatkal11d: {
    id: "11(d)",
    title: "Tatkal tickets and late running",
    quote:
      'Grant of refund in case of non-commencement or missing of journey due to late running of train shall be governed by clause 6 " Train Running More than Three hours Late and passenger not travelled".',
  },
  cancelled5a: {
    id: "5(a)",
    title: "Train cancelled: e-tickets",
    quote:
      "In case of cancellation of trains, automatic full refund of fare on confirmed or RAC e-tickets shall be directly credited to the account from which booking transaction took place and online cancellation or filing of TDR shall not be required in such case.",
  },
  cancelled5b: {
    id: "5(b)",
    title: "Train cancelled: i-tickets",
    quote:
      "In case of i-ticket, the ticket can be cancelled upto 72 hrs after the scheduled departure of train at any computerized reservation counter.",
  },
  wl4a: {
    id: "4(a)",
    title: "Fully wait-listed e-ticket after charting",
    quote:
      "In case of wait-listed e-tickets on which of all the passengers is on waiting list even after preparation of reservation chart, names of all such passengers booked on that Passenger Name Record (PNR) shall be dropped from the reservation chart and refund of fare shall be credited to the account from which booking transaction took place after deducting clerkage.",
  },
  diverted14: {
    id: "14",
    title: "Train diverted",
    quote:
      "TDR shall be filed upto Seventy Two hours of schedule departure of the train at passenger's Boarding station",
  },
  premium12: {
    id: "12",
    title: "Premium Special Trains",
    quote:
      "Cancellation of CNF/RAC ticket booked in Premium Special Trains is not allowed. However, ticket can be cancelled only if the train is cancelled.",
  },
  falseClaim14: {
    id: "14 (note)",
    title: "False TDR claims",
    quote:
      "If TDR claim is found to be false, it may lead to legal action or IRCTC USER LOGIN ID will be deactivated without any prior notice.",
  },
} satisfies Record<string, ClauseRef>;

export const TDR_REASONS = {
  late: "Train Late More Than Three Hours and Passenger Not Travelled.",
  divertedNotTravelled: "Train Diverted And Passenger Not Travelled",
  divertedSkipsBoarding: "Train Diverted And Train Not Touching Boarding Station.",
  divertedSkipsDestination: "Train Diverted And Train Not Touching Destination Station.",
} as const;
