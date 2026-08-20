/**
 * Background task queue port.
 *
 * Backed by Cloudflare Queues today, Yandex Message Queue after the
 * migration. Both are at-least-once, so consumers must stay idempotent.
 */

export interface AiTask {
  chatId: string;
  orgId: string;
  userMessage: string;
  /** Room to broadcast the result to, when the dashboard is listening. */
  chatRoomId?: string;
}

export interface TaskQueue {
  enqueueAiTask(task: AiTask): Promise<void>;
}
