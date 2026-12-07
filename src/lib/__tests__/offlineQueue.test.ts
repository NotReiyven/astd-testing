import { beforeEach, describe, expect, it, vi } from "vitest";

const idbMock = vi.hoisted(() => {
  const records = new Map<string, unknown>();

  return {
    records,
    get: vi.fn(async (key: string) => records.get(key)),
    set: vi.fn(async (key: string, value: unknown) => {
      records.set(key, value);
    }),
  };
});

vi.mock("idb-keyval", () => ({
  get: idbMock.get,
  set: idbMock.set,
}));

import {
  enqueueSigned,
  getVerifiedQueue,
  migrateLegacyQueue,
  removeVerifiedItems,
  type QueueKey,
} from "../offlineQueue";

const QUEUE_KEY: QueueKey = "astd_offline_inventory";
const USER_ID = "test-user-123";

describe("offline queue synchronization metadata", () => {
  beforeEach(() => {
    idbMock.records.clear();
    idbMock.get.mockClear();
    idbMock.set.mockClear();

    if (!globalThis.crypto?.subtle) {
      throw new Error(
        "This test requires Web Crypto (crypto.subtle), available in supported Node.js versions."
      );
    }
  });

  it("persists a stable sync ID and retry count when enqueuing", async () => {
    const result = await enqueueSigned(
      QUEUE_KEY,
      { action: "UPSERT", userId: USER_ID, unitId: "unit-a", quantity: 2 },
      USER_ID
    );

    expect(result).toBe(true);

    const stored = idbMock.records.get(QUEUE_KEY) as Record<string, unknown>[];
    expect(stored).toHaveLength(1);
    expect(stored[0]._syncId).toEqual(expect.any(String));
    expect(stored[0]._attempts).toBe(0);

    const firstSyncId = stored[0]._syncId;
    const verified = await getVerifiedQueue(QUEUE_KEY, USER_ID);

    expect(verified.items).toHaveLength(1);
    expect(verified.items[0]._syncId).toBe(firstSyncId);
    expect(verified.items[0]._attempts).toBe(0);
  });

  it("backfills and persists IDs for previously signed items without sync metadata", async () => {
    await enqueueSigned(
      QUEUE_KEY,
      { action: "REMOVE", userId: USER_ID, unitId: "unit-b" },
      USER_ID
    );

    const stored = idbMock.records.get(QUEUE_KEY) as Record<string, unknown>[];
    delete stored[0]._syncId;
    delete stored[0]._attempts;
    idbMock.records.set(QUEUE_KEY, stored);

    const firstRead = await getVerifiedQueue(QUEUE_KEY, USER_ID);
    expect(firstRead.items).toHaveLength(1);
    expect(firstRead.items[0]._syncId).toEqual(expect.any(String));
    expect(firstRead.items[0]._attempts).toBe(0);

    const persisted = idbMock.records.get(QUEUE_KEY) as Record<string, unknown>[];
    const generatedId = persisted[0]._syncId;

    const secondRead = await getVerifiedQueue(QUEUE_KEY, USER_ID);
    expect(secondRead.items[0]._syncId).toBe(generatedId);
  });

  it("preserves retry attempts without invalidating the payload signature", async () => {
    await enqueueSigned(
      QUEUE_KEY,
      { action: "TOGGLE_PIN", userId: USER_ID, unitId: "unit-c", status: true },
      USER_ID
    );

    const stored = idbMock.records.get(QUEUE_KEY) as Record<string, unknown>[];
    stored[0]._attempts = 2;
    idbMock.records.set(QUEUE_KEY, stored);

    const verified = await getVerifiedQueue(QUEUE_KEY, USER_ID);

    expect(verified.items).toHaveLength(1);
    expect(verified.items[0]._attempts).toBe(2);
  });


  it("migrates legacy unsigned records with persistent IDs and canonical retry metadata", async () => {
    idbMock.records.set(QUEUE_KEY, [
      {
        action: "UPSERT",
        userId: USER_ID,
        unitId: "unit-legacy",
        quantity: 4,
        _queuedAt: 123,
        retryCount: 1,
      },
    ]);

    const migration = await migrateLegacyQueue(QUEUE_KEY, USER_ID);

    expect(migration).toEqual({ migrated: 1, skipped: 0 });

    const migrated = idbMock.records.get(QUEUE_KEY) as Record<string, unknown>[];
    expect(migrated).toHaveLength(1);
    expect(migrated[0]._syncId).toEqual(expect.any(String));
    expect(migrated[0]._attempts).toBe(1);
    expect(migrated[0].retryCount).toBeUndefined();

    const verified = await getVerifiedQueue(QUEUE_KEY, USER_ID);
    expect(verified.items).toHaveLength(1);
    expect(verified.items[0].unitId).toBe("unit-legacy");
    expect(verified.items[0]._attempts).toBe(1);
  });

  it("removes only the queue entries whose persisted IDs were processed", async () => {
    await enqueueSigned(
      QUEUE_KEY,
      { action: "UPSERT", userId: USER_ID, unitId: "unit-a", quantity: 1 },
      USER_ID
    );
    await enqueueSigned(
      QUEUE_KEY,
      { action: "UPSERT", userId: USER_ID, unitId: "unit-b", quantity: 3 },
      USER_ID
    );

    const verified = await getVerifiedQueue(QUEUE_KEY, USER_ID);
    expect(verified.items).toHaveLength(2);

    const processedId = verified.items[0]._syncId;
    await removeVerifiedItems(QUEUE_KEY, [processedId]);

    const remaining = idbMock.records.get(QUEUE_KEY) as Record<string, unknown>[];
    expect(remaining).toHaveLength(1);
    expect(remaining[0]._syncId).toBe(verified.items[1]._syncId);
    expect(remaining[0].unitId).toBe("unit-b");
  });
});
