import { Router } from "express";
import { getLinkedInJobs } from "../controllers/linkedin-jobs.controller";

export const linkedInJobsRouter = Router();

/**
 * @openapi
 * /api/linkedin-jobs:
 *   get:
 *     tags: [LinkedIn Jobs]
 *     summary: Search LinkedIn job postings
 *     description: Each request uses one search from the configured SearchApi plan.
 *     security:
 *       - sessionCookie: []
 *     parameters:
 *       - in: query
 *         name: q
 *         required: true
 *         description: Job title, skill, or company keywords.
 *         schema: { type: string, minLength: 1, maxLength: 500 }
 *       - in: query
 *         name: location
 *         description: City, region, or country. Searches worldwide when omitted.
 *         schema: { type: string, minLength: 1, maxLength: 200 }
 *       - in: query
 *         name: postedWithin
 *         description: Only postings from the last hour, day, week, or month.
 *         schema: { type: string, enum: [hour, day, week, month] }
 *       - in: query
 *         name: page
 *         schema: { type: integer, minimum: 1, maximum: 95, default: 1 }
 *     responses:
 *       '200':
 *         description: Matching postings in provider order.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [jobs, page, hasNextPage]
 *               properties:
 *                 jobs:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/LinkedInJob'
 *                 page: { type: integer }
 *                 hasNextPage: { type: boolean }
 *       '400':
 *         description: Invalid search parameters.
 *       '401':
 *         description: Authentication required.
 *       '404':
 *         description: LinkedIn job search is unconfigured or unavailable for this account.
 *       '502':
 *         description: The job search provider is unavailable or returned an unexpected response.
 */
linkedInJobsRouter.get("/", getLinkedInJobs);
