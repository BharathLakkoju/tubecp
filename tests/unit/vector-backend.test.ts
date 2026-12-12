import { afterEach, describe, expect, it } from "vitest";
import {
  chatVectorBackend,
  redisVectorIndexWritesEnabled,
  resolveChatVectorBackend,
} from "@/lib/store/vector-backend";

describe("vector backend flags", () => {
  const originalBackend = process.env.CHAT_VECTOR_BACKEND;
  const originalWrites = process.env.REDIS_VECTOR_INDEX_WRITES;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalGval = process.env.GVAL_HTTP_URL;

  afterEach(() => {
    process.env.CHAT_VECTOR_BACKEND = originalBackend;
    process.env.REDIS_VECTOR_INDEX_WRITES = originalWrites;
    process.env.NODE_ENV = originalNodeEnv;
    process.env.GVAL_HTTP_URL = originalGval;
  });

  it("defaults to Upstash Vector without Redis IVF writes", () => {
    delete process.env.CHAT_VECTOR_BACKEND;
    delete process.env.REDIS_VECTOR_INDEX_WRITES;
    expect(chatVectorBackend()).toBe("upstash");
    expect(resolveChatVectorBackend()).toBe("upstash");
    expect(redisVectorIndexWritesEnabled()).toBe(false);
  });

  it("treats CHAT_VECTOR_BACKEND=redis as rollback for both read and write", () => {
    process.env.CHAT_VECTOR_BACKEND = "redis";
    expect(resolveChatVectorBackend()).toBe("redis");
    expect(redisVectorIndexWritesEnabled()).toBe(true);
  });

  it("selects gval when GVAL_HTTP_URL is set", () => {
    delete process.env.CHAT_VECTOR_BACKEND;
    process.env.GVAL_HTTP_URL = "http://127.0.0.1:9091";
    expect(chatVectorBackend()).toBe("gval");
    expect(resolveChatVectorBackend()).toBe("gval");
  });
});
