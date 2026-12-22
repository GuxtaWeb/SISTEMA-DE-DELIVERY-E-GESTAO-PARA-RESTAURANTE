/** Endereço público, usado em metadados e em links absolutos. */
export const siteUrl = new URL(
  process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3100",
);
