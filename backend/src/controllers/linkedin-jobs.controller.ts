import type { Request, Response } from "express";
import { searchLinkedInJobs } from "../services/linkedin-jobs.service";
import { linkedInJobsQuerySchema } from "../validators/linkedin-jobs.validator";

export async function getLinkedInJobs(req: Request, res: Response) {
  res.setHeader("Cache-Control", "private, no-store");

  const parsed = linkedInJobsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid job search", details: parsed.error.flatten() });
    return;
  }

  try {
    const results = await searchLinkedInJobs(req.user!.email, parsed.data);
    if (!results) {
      res.status(404).json({ error: "LinkedIn job search is not available for this account" });
      return;
    }
    res.json(results);
  } catch (error) {
    // Provider errors carry only a status or parse problem, never the API key.
    console.error("LinkedIn job search failed:", error instanceof Error ? error.message : "Unknown error");
    res.status(502).json({ error: "Unable to search LinkedIn jobs" });
  }
}
