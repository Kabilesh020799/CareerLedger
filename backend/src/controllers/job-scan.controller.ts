import type { Request, Response } from "express";
import { listScanTabs } from "../services/job-scan.service";

export async function getJobScan(req: Request, res: Response) {
  res.setHeader("Cache-Control", "private, no-store");

  try {
    const tabs = await listScanTabs(req.user!.id);
    if (tabs === null) {
      res.status(404).json({ error: "Job Scan is not connected for this account" });
      return;
    }
    res.json({ tabs });
  } catch {
    res.status(502).json({ error: "Unable to load jobs from Google Sheets" });
  }
}
