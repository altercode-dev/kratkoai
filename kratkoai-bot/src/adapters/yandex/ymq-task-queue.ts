import {
  SQSClient,
  SendMessageCommand,
  ReceiveMessageCommand,
  DeleteMessageCommand,
  type SQSClientConfig,
} from "@aws-sdk/client-sqs";
import type { TaskQueue, AiTask } from "../../ports";

/**
 * Yandex Message Queue implementation of the task queue port.
 *
 * YMQ speaks the SQS API, so the AWS SDK works unchanged against Yandex's
 * endpoint. Credentials are a Yandex service account's static access key.
 */
export const YMQ_ENDPOINT = "https://message-queue.api.cloud.yandex.net";
export const YMQ_REGION = "ru-central1";

export interface YmqConfig {
  queueUrl: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** Override for tests or a non-default endpoint. */
  endpoint?: string;
}

export function createYmqClient(config: YmqConfig): SQSClient {
  const clientConfig: SQSClientConfig = {
    region: YMQ_REGION,
    endpoint: config.endpoint ?? YMQ_ENDPOINT,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  };
  return new SQSClient(clientConfig);
}

export class YmqTaskQueue implements TaskQueue {
  constructor(
    private sqs: SQSClient,
    private queueUrl: string,
  ) {}

  async enqueueAiTask(task: AiTask): Promise<void> {
    await this.sqs.send(
      new SendMessageCommand({
        QueueUrl: this.queueUrl,
        MessageBody: JSON.stringify(task),
      }),
    );
  }
}

export interface ReceivedTask {
  task: AiTask;
  receiptHandle: string;
}

/**
 * Consumer side of the queue.
 *
 * Cloudflare pushed batches into a `queue()` handler; YMQ is pull-based, so
 * the Node runtime polls. Long polling keeps this cheap — the call blocks on
 * the server rather than spinning.
 *
 * Delivery is at-least-once on both platforms: a message is only deleted
 * after its handler returns, so a crash mid-processing replays it. Handlers
 * must stay idempotent.
 */
export class YmqTaskConsumer {
  constructor(
    private sqs: SQSClient,
    private queueUrl: string,
    private waitTimeSeconds = 20,
    private maxMessages = 10,
  ) {}

  async receive(): Promise<ReceivedTask[]> {
    const response = await this.sqs.send(
      new ReceiveMessageCommand({
        QueueUrl: this.queueUrl,
        MaxNumberOfMessages: this.maxMessages,
        WaitTimeSeconds: this.waitTimeSeconds,
      }),
    );

    const received: ReceivedTask[] = [];
    for (const message of response.Messages ?? []) {
      if (!message.Body || !message.ReceiptHandle) continue;
      try {
        received.push({
          task: JSON.parse(message.Body) as AiTask,
          receiptHandle: message.ReceiptHandle,
        });
      } catch {
        // A body that will never parse would otherwise be redelivered
        // forever. Drop it and let the queue's redrive policy record it.
        await this.acknowledge(message.ReceiptHandle);
      }
    }
    return received;
  }

  async acknowledge(receiptHandle: string): Promise<void> {
    await this.sqs.send(
      new DeleteMessageCommand({
        QueueUrl: this.queueUrl,
        ReceiptHandle: receiptHandle,
      }),
    );
  }
}
