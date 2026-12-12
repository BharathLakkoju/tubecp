import { describe, expect, it } from "vitest";
import { decidePolicy } from "@/lib/gval/policy";
import { profileContent, profileQuery } from "@/lib/gval/profile";
import { parseGvalFilename, gvalFilename } from "@/lib/gval/sync";
import type { KnowledgeBaseRecord } from "@/lib/types";

const kb = {
  kbId: "kb1",
  topic: "RAG evals",
  videoIds: ["abc"],
  chunkIds: ["abc:1"],
  chunksIndexed: 1,
  videosIndexed: 1,
  totalMinutes: 10,
  status: "ready",
  createdAt: "",
  userId: "u",
  rankedVideos: [
    {
      videoId: "abc",
      title: "RAG evals",
      channel: "x",
      url: "",
      thumbnailUrl: "",
      relevanceScore: 1,
      whyRelevant: "",
      discussionLevel: "substantial",
    },
  ],
} as KnowledgeBaseRecord;

describe("gval policy", () => {
  it("uses lexical for quoted and temporal transcript questions", () => {
    const content = profileContent(kb, [
      { text: "the model fails when recall drops", timestamp: 12, videoId: "abc" },
    ]);
    expect(decidePolicy(content, profileQuery('what does she mean by "recall@"')).mode).toBe(
      "lexical"
    );
    expect(decidePolicy(content, profileQuery("when does he mention timestamps")).mode).toBe(
      "lexical"
    );
  });

  it("uses dense for conceptual questions on repetitive transcripts", () => {
    const content = profileContent(kb, [
      {
        text: "why rag why rag why rag why rag retrieval retrieval retrieval",
        timestamp: 1,
        videoId: "abc",
      },
    ]);
    const policy = decidePolicy(content, profileQuery("why does hybrid retrieval help"));
    expect(policy.mode).toBe("dense");
  });

  it("widens k after low self-eval recall", () => {
    const content = profileContent(kb, [
      { text: "chunk text about evals", timestamp: 0, videoId: "abc" },
    ]);
    const policy = decidePolicy(content, profileQuery("what is rag evaluation"), 0.2);
    expect(policy.mode).toBe("hybrid");
    expect(policy.k).toBeGreaterThanOrEqual(16);
  });

  it("round-trips video metadata in gval filenames", () => {
    const filename = gvalFilename({
      videoId: "abc",
      timestamp: 42.5,
      title: "Talk",
    });
    expect(parseGvalFilename(filename)).toEqual({
      videoId: "abc",
      timestamp: 42.5,
      title: "Talk",
    });
  });
});
