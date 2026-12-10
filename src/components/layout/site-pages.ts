// The public pages, in order. The top nav and the footer both read this one list, so they always match: add or
// rename a page here, never in either component.
export const SITE_PAGES = [
  { href: "/events", label: "Events" },
  { href: "/appeals", label: "Appeals" },
  { href: "/organizations", label: "Organizations" },
  { href: "/transparency", label: "Transparency" },
  { href: "/leaderboard", label: "Leaderboard" },
] as const;

/** The developer's GitHub, credited in the site footer and the landing page's footer. */
export const DEVELOPER_GITHUB = "https://github.com/sirius-04";
