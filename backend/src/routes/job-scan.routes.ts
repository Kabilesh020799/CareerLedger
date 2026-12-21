import { Router } from "express";
import { getJobScan } from "../controllers/job-scan.controller";
import { jobScanViewController } from "../controllers/job-scan-view.controller";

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

/**
 * @openapi
 * /api/job-scan/views:
 *   get:
 *     tags: [Job Scan]
 *     summary: List the Job Scan postings the signed-in user has opened
 *     security:
 *       - sessionCookie: []
 *     responses:
 *       '200':
 *         description: Viewed postings, most recently opened first.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [views]
 *               properties:
 *                 views:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/JobScanView'
 *       '401':
 *         description: Authentication required.
 *   put:
 *     tags: [Job Scan]
 *     summary: Mark a posting as viewed, or refresh when it was last opened
 *     security:
 *       - sessionCookie: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/JobScanViewInput'
 *     responses:
 *       '200':
 *         description: The posting's viewed state.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/JobScanView'
 *       '400':
 *         description: The posting link is not a valid HTTP or HTTPS URL.
 *       '401':
 *         description: Authentication required.
 *   delete:
 *     tags: [Job Scan]
 *     summary: Mark a posting as not viewed
 *     security:
 *       - sessionCookie: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/JobScanViewInput'
 *     responses:
 *       '204':
 *         description: The posting is no longer marked as viewed. Clearing an unviewed posting also succeeds.
 *       '400':
 *         description: The posting link is not a valid HTTP or HTTPS URL.
 *       '401':
 *         description: Authentication required.
 */
jobScanRouter.get("/views", jobScanViewController.list);
jobScanRouter.put("/views", jobScanViewController.markViewed);
jobScanRouter.delete("/views", jobScanViewController.markUnviewed);
