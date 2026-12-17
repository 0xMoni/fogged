// ISO-8601 with offset, e.g. 2025-12-29T22:35:00+05:30
export type IsoDateTime = string;

export type TicketType = "E_TICKET" | "I_TICKET";
export type BookingStatus = "CNF" | "RAC" | "WL" | "PARTIAL";
export type Quota = "GENERAL" | "TATKAL" | "PREMIUM_TATKAL" | "LADIES" | "SENIOR" | "OTHER";

export interface Ticket {
  pnr: string;
  trainNo: string;
  trainName?: string;
  boardingStation: string;
  destinationStation: string;
  travelClass: string;
  scheduledDeparture: IsoDateTime; // from boarding station
  fare: number; // rupees, whole PNR
  passengers: number;
  status: BookingStatus;
  quota: Quota;
  ticketType: TicketType;
  chartPrepared?: boolean;
  premiumSpecialTrain?: boolean;
}

export type Situation =
  | {
      kind: "LATE";
      expectedDeparture: IsoDateTime;
      departed?: boolean;
    }
  | { kind: "CANCELLED" }
  | {
      kind: "DIVERTED";
      variant: "PASSENGER_NOT_TRAVELLED" | "SKIPS_BOARDING" | "SKIPS_DESTINATION";
    };

export type Outcome =
  | "FULL_REFUND"
  | "AUTO_REFUND"
  | "REFUND_CLAIMABLE"
  | "TOO_LATE"
  | "NO_SPECIAL_REFUND"
  | "UNSURE";

export type Action = "FILE_TDR" | "SURRENDER_AT_COUNTER" | "NONE" | "CHECK_IRCTC";

export interface ClauseRef {
  id: string;
  title: string;
  quote: string;
}

export interface Verdict {
  outcome: Outcome;
  action: Action;
  amount: number | null;
  amountNote?: string;
  delayMinutes: number | null;
  deadline: IsoDateTime | null;
  deadlineKind: "ACTUAL_DEPARTURE" | "FIXED" | null;
  tdrReason?: string;
  steps: string[];
  warnings: string[];
  clauses: ClauseRef[];
}
