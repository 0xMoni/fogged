import { z } from "zod";

const isoDateTime = z.string().refine((s) => !Number.isNaN(Date.parse(s)), "must be an ISO date-time");

export const ticketSchema = z.object({
  pnr: z.string().regex(/^\d{10}$/, "PNR is 10 digits"),
  trainNo: z.string().regex(/^\d{5}$/, "train number is 5 digits"),
  trainName: z.string().max(80).optional(),
  boardingStation: z.string().regex(/^[A-Z]{2,5}$/),
  destinationStation: z.string().regex(/^[A-Z]{2,5}$/),
  travelClass: z.string().max(3),
  scheduledDeparture: isoDateTime,
  fare: z.number().nonnegative().max(500_000),
  passengers: z.number().int().min(1).max(6),
  status: z.enum(["CNF", "RAC", "WL", "PARTIAL"]),
  quota: z.enum(["GENERAL", "TATKAL", "PREMIUM_TATKAL", "LADIES", "SENIOR", "OTHER"]),
  ticketType: z.enum(["E_TICKET", "I_TICKET"]),
  chartPrepared: z.boolean().optional(),
  premiumSpecialTrain: z.boolean().optional(),
});

export const situationSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("LATE"), expectedDeparture: isoDateTime, departed: z.boolean().optional() }),
  z.object({ kind: z.literal("CANCELLED") }),
  z.object({ kind: z.literal("DIVERTED"), variant: z.enum(["PASSENGER_NOT_TRAVELLED", "SKIPS_BOARDING", "SKIPS_DESTINATION"]) }),
]);

export const createCaseSchema = z.object({ ticket: ticketSchema, situation: situationSchema });

export const updateCaseSchema = z.object({
  situation: situationSchema.optional(),
  tdrRef: z.string().trim().min(3).max(40).optional(),
  status: z.enum(["OPEN", "FILED", "REFUNDED", "CLOSED"]).optional(),
});

export const extractSchema = z.object({ text: z.string().min(10).max(4000) });
