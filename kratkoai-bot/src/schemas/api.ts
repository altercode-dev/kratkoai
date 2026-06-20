import { z } from "zod";

export const SendMessageSchema = z.object({
  chatId: z.union([z.string(), z.number()]),
  ticketId: z.union([z.string(), z.number()]).optional(),
  text: z.string().min(1).max(4096),
}).strict();

export const UpdateStatusSchema = z.object({
  status: z.enum(["new", "processing", "resolved", "closed", "escalated"]),
}).strict();

export const KnowledgeSchema = z.object({
  content: z.string().max(200_000),
}).strict();

export const BotConnectSchema = z.object({
  botToken: z.string().min(1),
  webhookUrl: z.string().optional(),
}).strict();
