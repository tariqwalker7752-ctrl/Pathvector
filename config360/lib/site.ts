/** The main PathVector site, which VE is the Virtual Edition of. */
export const PATHVECTOR_URL = "https://path-vector.vercel.app/";

/** Set NEXT_PUBLIC_SITE_URL when the site has an address; until then links are relative to this placeholder. */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
