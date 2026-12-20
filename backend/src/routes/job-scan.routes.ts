import { Router } from "express";
import { getJobScan } from "../controllers/job-scan.controller";

export const jobScanRouter = Router();

/**
 * @openapi
 * /api/job-scan:
 *   get:
 *     tags: [Job Scan]
 *     summary: List postings from each job tab of the configured spreadsheet
 *     security:
 *       - sessionCookie: []
 *     responses:
 *       '200':
 *         description: Job tabs and their rows in spreadsheet order. Chart and dashboard tabs are omitted.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [tabs]
 *               properties:
 *                 tabs:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/ScanTab'
 *       '401':
 *         description: Authentication required.
 *       '404':
 *         description: Job Scan is unavailable for this account.
 *       '502':
 *         description: The connected spreadsheet is unavailable.
 */
jobScanRouter.get("/", getJobScan);
