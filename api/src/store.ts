import { randomBytes } from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import type { Situation, Ticket, Verdict } from "./rules/types.js";

export type CaseStatus = "OPEN" | "FILED" | "REFUNDED" | "CLOSED";

export interface Case {
  id: string;
  ticket: Ticket;
  situation: Situation;
  verdict: Verdict;
  status: CaseStatus;
  tdrRef?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CaseStore {
  get(id: string): Promise<Case | undefined>;
  put(c: Case): Promise<void>;
}

const THIRTY_DAYS = 30 * 24 * 3600;

export const newCaseId = () => randomBytes(9).toString("base64url");

// AWS_ENDPOINT_URL_DYNAMODB points the SDK at DynamoDB Local when running locally
export function dynamoStore(table = process.env.TABLE_NAME ?? "fogged"): CaseStore {
  const db = DynamoDBDocumentClient.from(new DynamoDBClient({}), { marshallOptions: { removeUndefinedValues: true } });
  return {
    async get(id) {
      const { Item } = await db.send(new GetCommand({ TableName: table, Key: { pk: `CASE#${id}`, sk: "CASE" } }));
      if (!Item) return undefined;
      const { pk, sk, ttl, ...c } = Item;
      return c as Case;
    },
    async put(c) {
      const ttl = Math.floor(Date.parse(c.createdAt) / 1000) + THIRTY_DAYS;
      await db.send(new PutCommand({ TableName: table, Item: { pk: `CASE#${c.id}`, sk: "CASE", ttl, ...c } }));
    },
  };
}

export function memoryStore(): CaseStore {
  const cases = new Map<string, Case>();
  return {
    get: async (id) => structuredClone(cases.get(id)),
    put: async (c) => void cases.set(c.id, structuredClone(c)),
  };
}
