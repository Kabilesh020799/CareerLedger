import { z } from "zod";

/** Last result page SearchApi serves for a LinkedIn job search. */
export const maxLinkedInJobsPage = 95;

export const postedWithinPeriods = ["hour", "day", "week", "month"] as const;

export const linkedInJobsQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(500),
    location: z.string().trim().min(1).max(200).optional(),
    postedWithin: z.enum(postedWithinPeriods).optional(),
    page: z.coerce.number().int().min(1).max(maxLinkedInJobsPage).default(1),
  })
  .strict();

export type LinkedInJobsQuery = z.infer<typeof linkedInJobsQuerySchema>;
