import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createTestDatabase, PgliteClient } from "./helpers/pglite";
import { PgOrganizationRepository } from "../src/adapters/postgres/pg-organization-repository";
import { PgChatRepository } from "../src/adapters/postgres/pg-chat-repository";
import { PgKnowledgeRepository } from "../src/adapters/postgres/pg-knowledge-repository";
import { PgBotRepository } from "../src/adapters/postgres/pg-bot-repository";
import { PgSettingsRepository } from "../src/adapters/postgres/pg-settings-repository";
import { PgGdprRepository } from "../src/adapters/postgres/pg-gdpr-repository";
import type { Chat } from "../src/types/env";

const ORG = "org_test";
const OTHER_ORG = "org_other";

describe("PostgreSQL repositories", () => {
  let sql: PgliteClient;
  let orgs: PgOrganizationRepository;
  let chats: PgChatRepository;
  let knowledge: PgKnowledgeRepository;
  let bots: PgBotRepository;
  let settings: PgSettingsRepository;
  let gdpr: PgGdprRepository;

  beforeEach(async () => {
    sql = await createTestDatabase();
    orgs = new PgOrganizationRepository(sql);
    chats = new PgChatRepository(sql, orgs);
    knowledge = new PgKnowledgeRepository(sql, orgs);
    bots = new PgBotRepository(sql, orgs);
    settings = new PgSettingsRepository(sql, orgs);
    gdpr = new PgGdprRepository(sql);
  });

  afterEach(async () => {
    await sql.close();
  });

  function makeChat(overrides?: Partial<Chat>): Chat {
    const now = Date.now();
    return {
      id: "chat-1",
      chatId: 123,
      orgId: ORG,
      senderName: "Иван Петров",
      senderUsername: "ivan",
      status: "new",
      priority: "P2",
      category: "Other",
      messages: [],
      createdAt: now,
      updatedAt: now,
      slaMinutes: 120,
      ...overrides,
    };
  }

  // ---------------------------------------------------------------------
  // The bug this whole migration had to fix.
  // ---------------------------------------------------------------------

  describe("organisation foreign key", () => {
    it("still rejects a dependent write when the organisation is missing", async () => {
      // Guards the constraint itself: if this ever stops throwing, the schema
      // has lost the foreign key that made the D1 version fail silently.
      await expect(
        sql.query(
          `INSERT INTO organization_settings (org_id, settings) VALUES ($1, '{}'::jsonb)`,
          ["ghost_org"],
        ),
      ).rejects.toThrow();
    });

    it("saves settings for a brand new organisation", async () => {
      // This is the P0 "settings do not save" bug: no organisation row had
      // ever been created, so the insert failed its foreign key check.
      await settings.upsert(ORG, { theme: "dark", ai_confidence_threshold: 80 });

      expect(await settings.get(ORG)).toEqual({
        theme: "dark",
        ai_confidence_threshold: 80,
      });
    });

    it("creates chats, knowledge and bot tokens for a new organisation", async () => {
      await chats.upsertChat(makeChat());
      await knowledge.upsert(ORG, "Условия возврата: 14 дней.");
      await bots.save(ORG, "token-abc", "mybot");

      expect(await chats.getChat(ORG, "chat-1")).not.toBeNull();
      expect((await knowledge.get(ORG)).content).toBe("Условия возврата: 14 дней.");
      expect(await bots.getBotToken(ORG)).toBe("token-abc");
    });

    it("is idempotent across repeated writes", async () => {
      await settings.upsert(ORG, { theme: "dark" });
      await knowledge.upsert(ORG, "one");
      await chats.upsertChat(makeChat());

      const { rows } = await sql.query("SELECT COUNT(*)::int AS n FROM organizations");
      expect(rows[0].n).toBe(1);
    });
  });

  // ---------------------------------------------------------------------

  describe("chats", () => {
    it("round-trips a chat with its messages", async () => {
      const chat = makeChat({
        messages: [
          { role: "user", text: "Где мой заказ?", timestamp: 1_700_000_000_000, aiSuggestion: "Проверяю", aiConfidence: 82 },
          { role: "manager", text: "Уже в пути", timestamp: 1_700_000_060_000 },
        ],
      });
      await chats.upsertChat(chat);

      const loaded = await chats.getChat(ORG, "chat-1");
      expect(loaded!.senderName).toBe("Иван Петров");
      expect(loaded!.messages).toHaveLength(2);
      expect(loaded!.messages[0].text).toBe("Где мой заказ?");
      expect(loaded!.messages[0].aiConfidence).toBe(82);
      expect(loaded!.messages[1].role).toBe("manager");
    });

    it("does not re-insert identical messages when the same chat is upserted twice", async () => {
      // NOTE: this covers replaying the *same chat object*, not a Telegram
      // retry. A real retry re-enters the webhook and stamps a fresh
      // timestamp, so this index does not catch it — that is handled by the
      // update_id idempotency check in routes/webhook.ts. An earlier version
      // of this test was described as covering retries and did not.
      const chat = makeChat({
        messages: [{ role: "user", text: "Здравствуйте", timestamp: 1_700_000_000_000 }],
      });

      await chats.upsertChat(chat);
      await chats.upsertChat(chat);
      await chats.upsertChat(chat);

      const loaded = await chats.getChat(ORG, "chat-1");
      expect(loaded!.messages).toHaveLength(1);
    });

    it("increments version on update", async () => {
      await chats.upsertChat(makeChat());
      await chats.upsertChat(makeChat({ senderName: "Updated" }));

      const loaded = await chats.getChat(ORG, "chat-1");
      expect(loaded!.version).toBe(2);
      expect(loaded!.senderName).toBe("Updated");
    });

    it("scopes reads to the owning organisation", async () => {
      await chats.upsertChat(makeChat());
      expect(await chats.getChat(OTHER_ORG, "chat-1")).toBeNull();
    });

    it("reports whether a status update matched", async () => {
      await chats.upsertChat(makeChat());

      expect(await chats.updateStatus("chat-1", ORG, "resolved")).toBe(true);
      expect(await chats.updateStatus("chat-1", OTHER_ORG, "closed")).toBe(false);
      expect(await chats.updateStatus("missing", ORG, "closed")).toBe(false);
    });

    it("finds Cyrillic text regardless of case", async () => {
      // SQLite's LIKE is case-insensitive for ASCII only, so Cyrillic search
      // was effectively case-sensitive. ILIKE fixes that.
      await chats.upsertChat(
        makeChat({ messages: [{ role: "user", text: "Проблема с ДОСТАВКОЙ", timestamp: Date.now() }] }),
      );

      expect(await chats.search(ORG, "доставкой")).toHaveLength(1);
      expect(await chats.search(ORG, "ПРОБЛЕМА")).toHaveLength(1);
      expect(await chats.search(ORG, "иван")).toHaveLength(1);
      expect(await chats.search(ORG, "возврат")).toHaveLength(0);
    });

    it("aggregates stats by status and category", async () => {
      await chats.upsertChat(makeChat({ id: "a", chatId: 1, status: "new", category: "Billing" }));
      await chats.upsertChat(makeChat({ id: "b", chatId: 2, status: "resolved", category: "Billing" }));
      await chats.upsertChat(makeChat({ id: "c", chatId: 3, status: "resolved", category: "Shipping" }));

      const stats = await chats.getStats(ORG);
      expect(stats.total).toBe(3);
      expect(stats.today).toBe(3);
      expect(stats.byStatus).toEqual({ new: 1, resolved: 2 });
      expect(stats.byCategory).toEqual({ Billing: 2, Shipping: 1 });
    });

    it("lists organisations by chat status", async () => {
      await chats.upsertChat(makeChat({ id: "a", chatId: 1, status: "resolved" }));
      await chats.upsertChat(makeChat({ id: "b", chatId: 2, orgId: OTHER_ORG, status: "new" }));

      expect(await chats.listOrgIdsByStatus(["resolved"])).toEqual([ORG]);
      expect(await chats.listOrgIdsByStatus([])).toEqual([]);
    });
  });

  // These replace the Cloudflare KV chat-service tests deleted alongside that
  // store. The behaviour they cover — listing, ordering, tenant isolation —
  // is now the repository's job.
  describe("listing and filters", () => {
    const now = Date.now();

    async function seed() {
      await chats.upsertChat(
        makeChat({ id: "old", chatId: 1, status: "closed", updatedAt: now - 60_000 }),
      );
      await chats.upsertChat(
        makeChat({ id: "mid", chatId: 2, status: "new", updatedAt: now - 30_000 }),
      );
      await chats.upsertChat(
        makeChat({ id: "new", chatId: 3, status: "new", updatedAt: now }),
      );
    }

    it("returns an empty list for an organisation with no chats", async () => {
      expect(await chats.getChats(ORG)).toEqual([]);
    });

    it("orders by most recently updated", async () => {
      await seed();
      expect((await chats.getChats(ORG)).map((c) => c.id)).toEqual(["new", "mid", "old"]);
    });

    it("filters by status", async () => {
      await seed();
      const result = await chats.getChats(ORG, { status: "new" });
      expect(result.map((c) => c.id)).toEqual(["new", "mid"]);
    });

    it("filters by update time in milliseconds", async () => {
      // The port speaks milliseconds; passing seconds here would return
      // everything, which is exactly the bug this contract avoids.
      await seed();
      const result = await chats.getChats(ORG, { since: now - 45_000 });
      expect(result.map((c) => c.id)).toEqual(["new", "mid"]);
    });

    it("filters by Telegram chat id", async () => {
      await seed();
      expect((await chats.getChats(ORG, { chatId: "2" })).map((c) => c.id)).toEqual(["mid"]);
    });

    it("respects the limit", async () => {
      await seed();
      expect(await chats.getChats(ORG, { limit: 2 })).toHaveLength(2);
    });

    it("never returns another organisation's chats", async () => {
      await seed();
      await chats.upsertChat(makeChat({ id: "theirs", chatId: 9, orgId: OTHER_ORG }));

      const result = await chats.getChats(ORG);
      expect(result.map((c) => c.id)).not.toContain("theirs");
    });

    it("keeps every chat rather than evicting the oldest", async () => {
      // The KV index this replaced capped at MAX_CHATS and trimmed the front
      // of the list, silently dropping the oldest conversations.
      for (let i = 0; i < 600; i++) {
        await chats.upsertChat(makeChat({ id: `c${i}`, chatId: i, updatedAt: now - i * 1000 }));
      }

      expect((await chats.getStats(ORG)).total).toBe(600);
      expect(await chats.getChats(ORG, { limit: 600 })).toHaveLength(600);
    });
  });

  describe("getLastUpdate", () => {
    it("returns 0 when the organisation has no chats", async () => {
      expect(await chats.getLastUpdate(ORG)).toBe(0);
    });

    it("returns the most recent update in milliseconds", async () => {
      const now = Date.now();
      await chats.upsertChat(makeChat({ id: "a", chatId: 1, updatedAt: now - 60_000 }));
      await chats.upsertChat(makeChat({ id: "b", chatId: 2, updatedAt: now }));

      // Millisecond precision survives the timestamptz round trip.
      expect(await chats.getLastUpdate(ORG)).toBe(now);
    });

    it("is scoped per organisation", async () => {
      const now = Date.now();
      await chats.upsertChat(makeChat({ id: "mine", chatId: 1, updatedAt: now - 60_000 }));
      await chats.upsertChat(
        makeChat({ id: "theirs", chatId: 2, orgId: OTHER_ORG, updatedAt: now }),
      );

      expect(await chats.getLastUpdate(ORG)).toBe(now - 60_000);
    });

    it("advances when a message is added", async () => {
      await chats.upsertChat(makeChat({ id: "a", chatId: 1, updatedAt: Date.now() - 60_000 }));
      const before = await chats.getLastUpdate(ORG);

      await chats.addMessage("a", { role: "manager", text: "ответ" });

      expect(await chats.getLastUpdate(ORG)).toBeGreaterThan(before);
    });
  });

  // ---------------------------------------------------------------------

  describe("retention", () => {
    const DAY = 24 * 60 * 60 * 1000;

    it("only returns stale chats belonging to the requested organisation", async () => {
      // The original signature had no orgId while the caller looped per
      // organisation, so the first organisation deleted everyone's data.
      const old = Date.now() - 100 * DAY;

      await chats.upsertChat(makeChat({ id: "mine", chatId: 1, status: "resolved", updatedAt: old }));
      await chats.upsertChat(
        makeChat({ id: "theirs", chatId: 2, orgId: OTHER_ORG, status: "resolved", updatedAt: old }),
      );

      expect(await gdpr.getStaleChats(ORG, 90, ["resolved", "closed"])).toEqual(["mine"]);
      expect(await gdpr.getStaleChats(OTHER_ORG, 90, ["resolved", "closed"])).toEqual(["theirs"]);
    });

    it("leaves chats inside the retention window alone", async () => {
      await chats.upsertChat(
        makeChat({ id: "recent", status: "resolved", updatedAt: Date.now() - 10 * DAY }),
      );
      expect(await gdpr.getStaleChats(ORG, 90, ["resolved"])).toEqual([]);
    });

    it("ignores chats whose status is not up for retention", async () => {
      await chats.upsertChat(
        makeChat({ id: "open", status: "new", updatedAt: Date.now() - 500 * DAY }),
      );
      expect(await gdpr.getStaleChats(ORG, 90, ["resolved", "closed"])).toEqual([]);
    });
  });

  // ---------------------------------------------------------------------

  describe("gdpr", () => {
    beforeEach(async () => {
      await chats.upsertChat(
        makeChat({ messages: [{ role: "user", text: "привет", timestamp: Date.now() }] }),
      );
      await knowledge.upsert(ORG, "kb");
      await bots.save(ORG, "tok", "mybot");
      await settings.upsert(ORG, { theme: "dark" });
    });

    it("exports everything held for an organisation", async () => {
      expect(await gdpr.exportChats(ORG)).toHaveLength(1);
      expect(await gdpr.exportMessages(ORG)).toHaveLength(1);
      expect(await gdpr.exportSettings(ORG)).toEqual({ theme: "dark" });
      expect((await gdpr.exportKnowledgeBase(ORG))!.content).toBe("kb");
      expect((await gdpr.exportBotInfo(ORG))!.botUsername).toBe("mybot");
    });

    it("returns null for an organisation with nothing stored", async () => {
      expect(await gdpr.exportSettings(OTHER_ORG)).toBeNull();
      expect(await gdpr.exportKnowledgeBase(OTHER_ORG)).toBeNull();
      expect(await gdpr.exportBotInfo(OTHER_ORG)).toBeNull();
    });

    it("deletes an organisation's data and reports counts", async () => {
      expect(await gdpr.deleteMessages(ORG)).toBe(1);
      expect(await gdpr.deleteChats(ORG)).toBe(1);
      expect(await gdpr.deleteKnowledgeBase(ORG)).toBe(true);
      expect(await gdpr.deleteBotToken(ORG)).toBe(true);
      expect(await gdpr.deleteSettings(ORG)).toBe(true);

      expect(await gdpr.exportChats(ORG)).toHaveLength(0);
      expect(await gdpr.deleteKnowledgeBase(ORG)).toBe(false);
    });

    it("cascades message deletion when chats are removed by id", async () => {
      expect(await gdpr.deleteChatsByIds(["chat-1"])).toBe(1);

      const { rows } = await sql.query("SELECT COUNT(*)::int AS n FROM messages");
      expect(rows[0].n).toBe(0);
    });

    it("treats an empty id list as a no-op", async () => {
      expect(await gdpr.deleteChatsByIds([])).toBe(0);
      expect(await gdpr.deleteMessagesByChatIds([])).toBe(0);
    });
  });

  // ---------------------------------------------------------------------

  describe("bot tokens", () => {
    it("resolves an organisation from its token", async () => {
      await bots.save(ORG, "token-xyz", "mybot");
      expect(await bots.getOrgByToken("token-xyz")).toBe(ORG);
      expect(await bots.getOrgByToken("unknown")).toBeNull();
    });

    it("replaces a token on reconnect", async () => {
      await bots.save(ORG, "old", "mybot");
      await bots.save(ORG, "new", "mybot");

      expect(await bots.getBotToken(ORG)).toBe("new");
      expect(await bots.getOrgByToken("old")).toBeNull();
    });

    it("refuses to hand one token to two organisations", async () => {
      await bots.save(ORG, "shared", "mybot");
      await expect(bots.save(OTHER_ORG, "shared", "mybot")).rejects.toThrow();
    });

    it("clears the token on disconnect", async () => {
      await bots.save(ORG, "tok", "mybot");
      await bots.delete(ORG);
      expect(await bots.getBotToken(ORG)).toBeNull();
    });
  });

  // ---------------------------------------------------------------------

  describe("knowledge base", () => {
    it("returns an empty record when nothing is stored", async () => {
      expect(await knowledge.get(ORG)).toEqual({ content: "", updatedAt: 0 });
    });

    it("overwrites content and returns a timestamp in milliseconds", async () => {
      await knowledge.upsert(ORG, "first");
      const updatedAt = await knowledge.upsert(ORG, "second");

      expect((await knowledge.get(ORG)).content).toBe("second");
      expect(updatedAt).toBeGreaterThan(1_600_000_000_000);
      expect(updatedAt).toBeLessThan(Date.now() + 60_000);
    });
  });
});
