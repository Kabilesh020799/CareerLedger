import type { Session } from "express-session";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Lifetime of a sign-in without "Remember me". The browser cookie is a
 * browser-session cookie, so it is discarded when the browser closes; the
 * server-side record is still capped at this idle period.
 */
export const DEFAULT_SESSION_TTL_MS = 7 * DAY_MS;

/**
 * Idle period after which a remembered sign-in expires. The window slides
 * forward on each request, so an active user stays signed in until they sign
 * out.
 */
export const REMEMBER_ME_SESSION_TTL_MS = 30 * DAY_MS;

/**
 * Applies the persistence chosen at sign-in. Call after `req.login`, because
 * Passport regenerates the session during login. Without "Remember me" the
 * cookie keeps no expiry and therefore lasts only for the browser session.
 */
export function applySignInSessionLifetime(session: Session, rememberMe: boolean) {
  if (rememberMe) {
    session.cookie.maxAge = REMEMBER_ME_SESSION_TTL_MS;
  } else {
    session.cookie.expires = undefined;
  }
}
