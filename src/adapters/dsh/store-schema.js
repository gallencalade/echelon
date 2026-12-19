import { z } from 'zod';

export const DOMAIN_NAME = 'echelon';
export const DOMAIN_VERSION = 1;

const tokenUsageSchema = z.object({
  inputTokens: z.number(),
  outputTokens: z.number(),
  cacheReadTokens: z.number().optional(),
  cacheWriteTokens: z.number().optional(),
  reasoningTokens: z.number().optional(),
  totalTokens: z.number().optional(),
});

const selfTestSchema = z.object({
  ok: z.boolean(),
  at: z.number(),
  source: z.enum(['auto', 'manual']),
  reply: z.string(),
  toolNames: z.array(z.string()),
  usage: tokenUsageSchema.nullable(),
  error: z.string().nullable(),
});

const chatMessageSchema = z.object({
  id: z.string(),
  role: z.enum(['protagonist', 'commander']),
  text: z.string(),
  at: z.number(),
  toolNames: z.array(z.string()).optional(),
  usage: tokenUsageSchema.optional(),
});

const kvRecordSchema = z.object({
  value: z.string(),
  updatedAt: z.number(),
});

const globalSchema = z.object({
  schemaVersion: z.literal(1),
  bootCount: z.number().int().nonnegative(),
  lastBootAt: z.number(),
  commanderSessionId: z.string().nullable(),
  lastSelfTest: selfTestSchema.nullable(),
});

export const initialGlobal = {
  schemaVersion: 1,
  bootCount: 0,
  lastBootAt: 0,
  commanderSessionId: null,
  lastSelfTest: null,
};

export const domainSpec = {
  name: DOMAIN_NAME,
  version: DOMAIN_VERSION,
  tables: {
    kv: { valueSchema: kvRecordSchema },
    chat_messages: { valueSchema: chatMessageSchema },
  },
  global: {
    schema: globalSchema,
    initial: initialGlobal,
  },
};
