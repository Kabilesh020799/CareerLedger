import { z } from "zod";
import { httpOrHttpsUrlSchema } from "./http-url.validator";

/** Longest posting URL accepted, matching common browser and proxy limits. */
export const maxPostingUrlLength = 2048;

/**
 * Body naming one Job Scan posting by its link. The URL is normalized the same
 * way Job Scan normalizes sheet links, so a link read from the feed always
 * matches its stored view.
 */
export const jobScanViewSchema = z
  .object({
    url: z
      .string()
      .trim()
      .max(maxPostingUrlLength, `URL must be at most ${maxPostingUrlLength} characters`)
      .pipe(httpOrHttpsUrlSchema)
      .refine((value) => {
        const url = new URL(value);
        return !url.username && !url.password;
      }, { message: "URL must not contain credentials" })
      .transform((value) => new URL(value).href),
  })
  .strict();

export type JobScanViewInput = z.infer<typeof jobScanViewSchema>;
