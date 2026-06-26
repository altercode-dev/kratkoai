import { readFileSync } from "fs";

const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const SCRIPT_NAME = "kratkoai-bot-git";

const scriptContent = readFileSync("./dist/index.js", "utf-8");

const metadata = {
  main_module: "index.js",
  compatibility_date: "2026-03-10",
  compatibility_flags: ["nodejs_compat"],
  bindings: [
    { type: "kv_namespace", name: "MESSAGES_DB", namespace_id: "f46ce94e24ba4295a15e3097571fe3c0" },
    { type: "d1_database", name: "DB", database_id: "46d4bddd-bc83-4c93-851b-fb5d3d797cd3" },
    { type: "vectorize_index", name: "VECTORIZE", index_name: "knowledge-base" },
    { type: "ai", name: "AI" },
    { type: "durable_object_namespace", name: "CHAT_ROOM", class_name: "ChatRoom", environment: "production" },
    { type: "queue_producer", name: "AI_QUEUE", queue_name: "ai-processing" },
    { type: "ratelimit", name: "RATE_LIMITER", namespace_id: "1001" },
  ],
  migrations: [
    { tag: "v1", new_classes: ["ChatRoom"] },
  ],
};

const boundary = "----FormBoundary" + Math.random().toString(36).slice(2);

function buildBody() {
  const parts = [];

  parts.push(
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="metadata"\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    JSON.stringify(metadata) + "\r\n"
  );

  parts.push(
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="index.js"; filename="index.js"\r\n` +
    `Content-Type: application/javascript+module\r\n\r\n` +
    scriptContent + "\r\n"
  );

  parts.push(`--${boundary}--\r\n`);
  return parts.join("");
}

async function deploy() {
  const body = buildBody();
  console.log(`Uploading ${(body.length / 1024).toFixed(0)}KB...`);

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/workers/scripts/${SCRIPT_NAME}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
      },
      body,
    }
  );

  const data = await res.json();
  console.log(JSON.stringify(data, null, 2));

  if (data.success) {
    console.log("✅ Deploy successful!");
  } else {
    console.log("❌ Deploy failed:", data.errors);
    process.exit(1);
  }
}

deploy();
