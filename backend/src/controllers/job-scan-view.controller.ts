import type { Request, Response } from "express";
import { jobScanViewService } from "../services/job-scan-view.service";
import { jobScanViewSchema } from "../validators/job-scan-view.validator";

function userId(req: Request) {
  if (!req.user) throw new Error("Authenticated user is missing");
  return req.user.id;
}

function parseView(req: Request, res: Response) {
  const parsed = jobScanViewSchema.safeParse(req.body);
  if (parsed.success) return parsed.data;
  res.status(400).json({ error: "Invalid posting link", details: parsed.error.flatten() });
  return null;
}

export const jobScanViewController = {
  async list(req: Request, res: Response) {
    res.setHeader("Cache-Control", "private, no-store");
    const views = await jobScanViewService.list(userId(req));
    res.json({ views });
  },

  async markViewed(req: Request, res: Response) {
    const input = parseView(req, res);
    if (!input) return;
    res.json(await jobScanViewService.markViewed(userId(req), input.url));
  },

  async markUnviewed(req: Request, res: Response) {
    const input = parseView(req, res);
    if (!input) return;
    await jobScanViewService.markUnviewed(userId(req), input.url);
    res.status(204).end();
  },
};
