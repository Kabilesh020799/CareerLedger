import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { requireAuth } from "../middleware/require-auth";

const viewServiceMock = vi.hoisted(() => ({ list: vi.fn(), markViewed: vi.fn(), markUnviewed: vi.fn() }));
vi.mock("../services/job-scan-view.service", () => ({ jobScanViewService: viewServiceMock }));

import { jobScanRouter } from "./job-scan.routes";

const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  const id = req.header("x-test-user");
  if (id) req.user = { id } as Express.User;
  req.isAuthenticated = (() => Boolean(id)) as typeof req.isAuthenticated;
  next();
});
app.use("/api/job-scan", requireAuth, jobScanRouter);

const viewedAt = new Date("2026-12-21T10:00:00.000Z");

describe("Job Scan views API", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists the signed-in user's viewed postings without caching", async () => {
    viewServiceMock.list.mockResolvedValue([{ url: "https://example.invalid/a", viewedAt }]);

    const response = await request(app).get("/api/job-scan/views").set("x-test-user", "user-1");
    expect(response.status).toBe(200);
    expect(response.headers["cache-control"]).toBe("private, no-store");
    expect(response.body).toEqual({ views: [{ url: "https://example.invalid/a", viewedAt: viewedAt.toISOString() }] });
    expect(viewServiceMock.list).toHaveBeenCalledWith("user-1");
  });

  it("marks a normalized posting link as viewed for the signed-in user", async () => {
    viewServiceMock.markViewed.mockResolvedValue({ url: "https://example.invalid/a", viewedAt });

    const response = await request(app).put("/api/job-scan/views").set("x-test-user", "user-1")
      .send({ url: "  HTTPS://Example.invalid/a  " });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ url: "https://example.invalid/a", viewedAt: viewedAt.toISOString() });
    expect(viewServiceMock.markViewed).toHaveBeenCalledWith("user-1", "https://example.invalid/a");
  });

  it("clears a posting's viewed mark", async () => {
    viewServiceMock.markUnviewed.mockResolvedValue(undefined);

    const response = await request(app).delete("/api/job-scan/views").set("x-test-user", "user-1")
      .send({ url: "https://example.invalid/a" });
    expect(response.status).toBe(204);
    expect(viewServiceMock.markUnviewed).toHaveBeenCalledWith("user-1", "https://example.invalid/a");
  });

  it.each([
    ["a missing link", {}],
    ["a non-web link", { url: "javascript:alert(1)" }],
    ["a link with credentials", { url: "https://user:secret@example.invalid/a" }],
    ["an overlong link", { url: `https://example.invalid/${"a".repeat(2048)}` }],
    ["unexpected fields", { url: "https://example.invalid/a", userId: "someone-else" }],
  ])("rejects %s", async (_label, body) => {
    for (const method of ["put", "delete"] as const) {
      const response = await request(app)[method]("/api/job-scan/views").set("x-test-user", "user-1").send(body);
      expect(response.status).toBe(400);
      expect(response.body.error).toBe("Invalid posting link");
    }
    expect(viewServiceMock.markViewed).not.toHaveBeenCalled();
    expect(viewServiceMock.markUnviewed).not.toHaveBeenCalled();
  });

  it("requires a signed-in user", async () => {
    expect((await request(app).get("/api/job-scan/views")).status).toBe(401);
    expect((await request(app).put("/api/job-scan/views").send({ url: "https://example.invalid/a" })).status).toBe(401);
    expect(viewServiceMock.list).not.toHaveBeenCalled();
  });
});
