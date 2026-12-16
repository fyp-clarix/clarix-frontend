// Synthetic accounts made by the backend's demo seed (clarix-backend/src/seed, SEED 20261201). The seed is
// deterministic, so these emails stay the same on every run. Every one signs in with the seed password.
// If the seed's names, organizations or SEED change, regenerate this list.

/** Shown in development; in a production build only when NEXT_PUBLIC_DEMO_ACCOUNTS=on (a demo deployment). */
export const DEMO_ACCOUNTS_ON =
  process.env.NODE_ENV !== "production" ||
  process.env.NEXT_PUBLIC_DEMO_ACCOUNTS === "on";

/** The seed's SEED_PASSWORD; it defaults to password1234 there too. */
export const DEMO_PASSWORD =
  process.env.NEXT_PUBLIC_DEMO_PASSWORD || "password1234";

export type DemoAccount = {
  email: string;
  name: string;
  role: string;
  tryThis: string;
};
export type DemoGroup = { label: string; accounts: DemoAccount[] };

export const DEMO_GROUPS: DemoGroup[] = [
  {
    label: "Platform",
    accounts: [
      {
        email: "admin@example.com",
        name: "Clarix Admin",
        role: "System admin",
        tryThis: "Verify organizations, create events, suspend accounts",
      },
    ],
  },
  {
    label: "Kasih Monsun Relief Society",
    accounts: [
      {
        email: "chunkit@example.com",
        name: "Chunkit Yusuf",
        role: "Lead coordinator",
        tryThis: "Lead events, allocate stock, work with Sirius the copilot",
      },
      {
        email: "najwa@example.com",
        name: "Najwa Hamid",
        role: "Org admin",
        tryThis: "Manage members, volunteers, stock and the wallet",
      },
      {
        email: "aisyah@example.com",
        name: "Aisyah Hassan",
        role: "Coordinator",
        tryThis: "Contribute stock and post requests in events",
      },
      {
        email: "nadia@example.com",
        name: "Nadia Ismail",
        role: "Volunteer",
        tryThis: "Accept missions and submit proof",
      },
    ],
  },
  {
    label: "Members",
    accounts: [
      {
        email: "hafiz2@example.com",
        name: "Hafiz Abdullah",
        role: "Donor",
        tryThis: "Donate to requests and appeals",
      },
      {
        email: "adrian3@example.com",
        name: "Adrian Aziz",
        role: "Requester",
        tryThis: "Follow the requests they filed in events",
      },
      {
        email: "adrian2@example.com",
        name: "Adrian Selvam",
        role: "Applicant",
        tryThis: "Their organization is waiting for review",
      },
    ],
  },
];
