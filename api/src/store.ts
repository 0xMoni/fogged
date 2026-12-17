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
  telegramChatId?: number;
  email?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CaseStore {
  get(id: string): Promise<Case | undefined>;
  put(c: Case): Promise<void>;
  linkChat(chatId: number, caseId: string): Promise<void>;
  caseForChat(chatId: number): Promise<string | undefined>;
}

const THIRTY_DAYS = 30 * 24 * 3600;
const ttl = () => Math.floor(Date.now() / 1000) + THIRTY_DAYS;

export const newCaseId = () => randomBytes(9).toString("base64url");

// AWS_ENDPOINT_URL_DYNAMODB points the SDK at DynamoDB Local when running locally
export function dynamoStore(table = process.env.TABLE_NAME ?? "fogged"): CaseStore {
  const db = DynamoDBDocumentClient.from(new DynamoDBClient({}), { marshallOptions: { removeUndefinedValues: true } });
  const get = async (pk: string) => (await db.send(new GetCommand({ TableName: table, Key: { pk, sk: "_" } }))).Item;
  const put = (item: Record<string, unknown>) => db.send(new PutCommand({ TableName: table, Item: { sk: "_", ttl: ttl(), ...item } }));

  return {
    async get(id) {
      const item = await get(`CASE#${id}`);
      if (!item) return undefined;
      const { pk, sk, ttl, ...c } = item;
      return c as Case;
    },
    put: async (c) => void (await put({ pk: `CASE#${c.id}`, ...c })),
    linkChat: async (chatId, caseId) => void (await put({ pk: `CHAT#${chatId}`, caseId })),
    caseForChat: async (chatId) => (await get(`CHAT#${chatId}`))?.caseId as string | undefined,
  };
}

export function memoryStore(): CaseStore {
  const cases = new Map<string, Case>();
  const chats = new Map<number, string>();
  return {
    get: async (id) => structuredClone(cases.get(id)),
    put: async (c) => void cases.set(c.id, structuredClone(c)),
    linkChat: async (chatId, caseId) => void chats.set(chatId, caseId),
    caseForChat: async (chatId) => chats.get(chatId),
  };
}
