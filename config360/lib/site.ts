/** The main PathVector site, which VE is the Virtual Edition of. */
export const PATHVECTOR_URL = "https://path-vector.vercel.app/";

/** Next does not prefix plain URLs (public files, fetch) with the base path, so they go through this. */
export const asset = (path: string) => `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${path}`;

/** Set NEXT_PUBLIC_SITE_URL when the site has an address; until then links are relative to this placeholder. */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://path-vector.vercel.app/ve";
