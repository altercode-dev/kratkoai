import type { TaskQueue, AiTask } from "../../ports";

/** Cloudflare Queues implementation of the task queue port. */
export class CloudflareTaskQueue implements TaskQueue {
  constructor(private queue: Queue) {}

  async enqueueAiTask(task: AiTask): Promise<void> {
    await this.queue.send(task);
  }
}
