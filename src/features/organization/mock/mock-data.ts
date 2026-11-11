// TODO(backend): delete this file once the views call the API. Everything here is synthetic.
// Refusals use the backend's exact messages, thrown as the same ApiError the real client throws.
import { ApiError } from "@/lib/api";
import type { AddMemberValues, ApplyValues, StockValues } from "../form-schemas";
import type { ApplicationReviewRow, OrganizationType, OrgApplication, PublicOrganization } from "@/lib/api";
import type { Category, InventoryItem, Location, Member, MembershipRole } from "../types";

export const MOCK_ORG = { id: "019a4c00-0000-7000-8000-000000000001", name: "Pertubuhan Bantuan Contoh Kelantan" };
export const MOCK_SELF_ID = "019a4d00-0000-7000-8000-000000000001";

const delay = () => new Promise((resolve) => setTimeout(resolve, 450));
const uuid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const conflict = (message: string) => new ApiError(409, [message]);

const STATES = ["Kelantan", "Terengganu", "Pahang", "Johor", "Selangor", "Perak", "Kedah", "Sabah", "Sarawak", "Melaka", "Perlis", "Penang"];

export const MOCK_ORGANIZATIONS: PublicOrganization[] = STATES.flatMap((state, i) => [
  { id: `019a4c10-0000-7000-8000-0000000000${String(i * 2 + 10)}`, name: `Pertubuhan Bantuan Contoh ${state}`, type: "NGO" as const },
  { id: `019a4c10-0000-7000-8000-0000000000${String(i * 2 + 11)}`, name: `Agensi Bencana Contoh ${state}`, type: "GOVERNMENT_AGENCY" as const },
]).slice(0, 23);

// Matches clarix-backend/prisma/seed.sql.
export const MOCK_CATEGORIES: Category[] = [
  { id: "019a4b00-0000-7000-8000-000000000001", code: "FOOD", name: "Food", supportedType: "GOODS", allowedUnits: ["kg", "pack"] },
  { id: "019a4b00-0000-7000-8000-000000000002", code: "WATER", name: "Drinking water", supportedType: "GOODS", allowedUnits: ["litre", "bottle"] },
  { id: "019a4b00-0000-7000-8000-000000000003", code: "MEDICAL_SUPPLIES", name: "Medicine and medical supplies", supportedType: "GOODS", allowedUnits: ["box", "kit"] },
  { id: "019a4b00-0000-7000-8000-000000000004", code: "SHELTER_SUPPLIES", name: "Shelter supplies", supportedType: "GOODS", allowedUnits: ["piece", "set"] },
  { id: "019a4b00-0000-7000-8000-000000000005", code: "CLOTHING", name: "Clothing", supportedType: "GOODS", allowedUnits: ["piece", "set"] },
  { id: "019a4b00-0000-7000-8000-000000000006", code: "HYGIENE", name: "Hygiene items", supportedType: "GOODS", allowedUnits: ["pack", "kit"] },
  { id: "019a4b00-0000-7000-8000-000000000007", code: "CLEANUP", name: "Cleanup", supportedType: "SERVICE", allowedUnits: ["person-hour"] },
  { id: "019a4b00-0000-7000-8000-000000000008", code: "TRANSPORT", name: "Transport", supportedType: "SERVICE", allowedUnits: ["trip"] },
  { id: "019a4b00-0000-7000-8000-000000000009", code: "PHYSICAL_ASSISTANCE", name: "Physical assistance", supportedType: "SERVICE", allowedUnits: ["person-hour"] },
  { id: "019a4b00-0000-7000-8000-000000000010", code: "MEDICAL_ASSISTANCE", name: "Medical assistance", supportedType: "SERVICE", allowedUnits: ["person-hour"] },
  { id: "019a4b00-0000-7000-8000-000000000011", code: "MONETARY", name: "Monetary donation", supportedType: "FUNDS", allowedUnits: ["TRNSK"] },
];

export const MOCK_LOCATIONS: Location[] = [
  { id: "019a4b00-0000-7000-8000-000000000101", name: "Bukit Jalil National Stadium", publicAddress: "Jalan Barat, Bukit Jalil, 57000 Kuala Lumpur", latitude: 3.054722, longitude: 101.691389 },
  { id: "019a4b00-0000-7000-8000-000000000102", name: "Sultan Muhammad IV Stadium", publicAddress: "Jalan Mahmood, Kota Bharu, Kelantan", latitude: 6.123889, longitude: 102.243333 },
  { id: "019a4b00-0000-7000-8000-000000000103", name: "Sultan Mizan Zainal Abidin Stadium", publicAddress: "Gong Badak, off Jalan Lapangan Terbang, Kuala Nerus, Terengganu", latitude: 5.372778, longitude: 103.106389 },
  { id: "019a4b00-0000-7000-8000-000000000104", name: "Darul Makmur Stadium", publicAddress: "Jalan Stadium, Kuantan, Pahang", latitude: 3.814722, longitude: 103.323889 },
];

export const MOCK_MEMBERS: Member[] = [
  { id: "019a4e00-0000-7000-8000-000000000001", accountId: MOCK_SELF_ID, displayName: "Aisyah Rahman", email: "aisyah@example.com", role: "ORG_ADMIN", status: "ACTIVE", volunteerEnabled: false, joinedAt: "2026-10-12T02:10:00.000Z", endedAt: null },
  { id: "019a4e00-0000-7000-8000-000000000002", accountId: "019a4d00-0000-7000-8000-000000000002", displayName: "Daniel Tan", email: "daniel@example.com", role: "LEAD_COORDINATOR", status: "ACTIVE", volunteerEnabled: true, joinedAt: "2026-10-15T06:30:00.000Z", endedAt: null },
  { id: "019a4e00-0000-7000-8000-000000000003", accountId: "019a4d00-0000-7000-8000-000000000003", displayName: "Priya Nair", email: "priya@example.com", role: "COORDINATOR", status: "ACTIVE", volunteerEnabled: true, joinedAt: "2026-10-21T01:45:00.000Z", endedAt: null },
  { id: "019a4e00-0000-7000-8000-000000000004", accountId: "019a4d00-0000-7000-8000-000000000004", displayName: "Hafiz Ismail", email: "hafiz@example.com", role: "STAFF", status: "ACTIVE", volunteerEnabled: false, joinedAt: "2026-11-02T03:20:00.000Z", endedAt: null },
  { id: "019a4e00-0000-7000-8000-000000000005", accountId: "019a4d00-0000-7000-8000-000000000005", displayName: "Mei Ling Wong", email: "meiling@example.com", role: "STAFF", status: "INACTIVE", volunteerEnabled: false, joinedAt: "2026-10-16T08:00:00.000Z", endedAt: "2026-11-05T09:15:00.000Z" },
];

const CATEGORY = (code: string) => MOCK_CATEGORIES.find((c) => c.code === code)!;
const [BUKIT_JALIL, KOTA_BHARU, KUALA_NERUS, KUANTAN] = MOCK_LOCATIONS;
let stockId = 0;
function stock(code: string, location: Location, name: string, unit: string, availableQuantity: string, lowStockThreshold: string | null, day: number): InventoryItem {
  stockId += 1;
  return {
    id: `019a4f00-0000-7000-8000-${String(stockId).padStart(12, "0")}`,
    name,
    category: CATEGORY(code),
    location,
    unit,
    availableQuantity,
    lowStockThreshold,
    updatedAt: new Date(Date.UTC(2026, 10, day, 3 + (stockId % 8), (stockId * 7) % 60)).toISOString(),
  };
}

export const MOCK_INVENTORY: InventoryItem[] = [
  stock("WATER", KOTA_BHARU, "Bulk drinking water", "litre", "1200", "400", 8),
  stock("WATER", BUKIT_JALIL, "Bulk drinking water", "litre", "5400", "1500", 9),
  stock("WATER", KUANTAN, "Bulk drinking water", "litre", "210", "300", 6),
  stock("WATER", KUANTAN, "Bottled water 1.5 L", "bottle", "640", "800", 7),
  stock("WATER", BUKIT_JALIL, "Bottled water 1.5 L", "bottle", "3200", "600", 8),
  stock("WATER", KUALA_NERUS, "Bottled water 500 ml", "bottle", "1800", "400", 5),
  stock("FOOD", KOTA_BHARU, "White rice", "kg", "120.5", "150", 6),
  stock("FOOD", BUKIT_JALIL, "White rice", "kg", "2250", "500", 9),
  stock("FOOD", KUANTAN, "White rice", "kg", "640", "200", 4),
  stock("FOOD", KUALA_NERUS, "White rice", "kg", "380", "150", 7),
  stock("FOOD", BUKIT_JALIL, "Wheat flour", "kg", "410", "100", 5),
  stock("FOOD", KUALA_NERUS, "Sugar", "kg", "95", "60", 3),
  stock("FOOD", KUALA_NERUS, "Instant noodles", "pack", "300", "100", 4),
  stock("FOOD", KUANTAN, "Instant noodles", "pack", "860", "200", 5),
  stock("FOOD", BUKIT_JALIL, "Canned sardines", "pack", "1400", "300", 8),
  stock("FOOD", KOTA_BHARU, "Canned sardines", "pack", "75", "120", 9),
  stock("FOOD", KUANTAN, "Biscuits", "pack", "260", "80", 2),
  stock("MEDICAL_SUPPLIES", KOTA_BHARU, "First aid kit", "kit", "0", "25", 8),
  stock("MEDICAL_SUPPLIES", KUANTAN, "First aid kit", "kit", "66", "40", 3),
  stock("MEDICAL_SUPPLIES", BUKIT_JALIL, "Oral rehydration salts", "box", "410", "80", 7),
  stock("MEDICAL_SUPPLIES", KUALA_NERUS, "Paracetamol 500 mg", "box", "44", null, 4),
  stock("HYGIENE", KUALA_NERUS, "Family hygiene kit", "kit", "180", "60", 5),
  stock("HYGIENE", KUANTAN, "Family hygiene kit", "kit", "48", "50", 8),
  stock("HYGIENE", KOTA_BHARU, "Sanitary pads", "pack", "95", null, 2),
  stock("HYGIENE", BUKIT_JALIL, "Soap bars", "pack", "720", "150", 6),
  stock("SHELTER_SUPPLIES", KUANTAN, "Tarpaulin sheet", "piece", "72", "20", 4),
  stock("SHELTER_SUPPLIES", KOTA_BHARU, "Folding cot", "piece", "540", "200", 6),
  stock("SHELTER_SUPPLIES", BUKIT_JALIL, "Family tent", "set", "34", null, 1),
  stock("CLOTHING", BUKIT_JALIL, "Family clothing set", "set", "900", "150", 3),
  stock("CLOTHING", KUALA_NERUS, "Raincoat", "piece", "260", null, 2),
  stock("CLEANUP", KUANTAN, "Mud clearing crew", "person-hour", "320", "80", 7),
  stock("CLEANUP", KOTA_BHARU, "Mud clearing crew", "person-hour", "64", "100", 9),
  stock("PHYSICAL_ASSISTANCE", BUKIT_JALIL, "Loading crew", "person-hour", "240", "60", 5),
  stock("PHYSICAL_ASSISTANCE", KUANTAN, "Loading crew", "person-hour", "120", "40", 4),
  stock("TRANSPORT", KOTA_BHARU, "4WD lorry", "trip", "14", "20", 9),
  stock("TRANSPORT", KUALA_NERUS, "Boat transfer", "trip", "38", "10", 3),
  stock("MEDICAL_ASSISTANCE", BUKIT_JALIL, "Field nurse", "person-hour", "96", "24", 6),
  stock("MEDICAL_ASSISTANCE", KOTA_BHARU, "Field nurse", "person-hour", "30", "12", 8),
];

const SUBMITTED = "2026-11-03T03:00:00.000Z";
const REVIEWED = "2026-11-05T05:30:00.000Z";

export const MOCK_REJECTED_APPLICATION: OrgApplication = {
  id: "019a5000-0000-7000-8000-000000000001",
  name: "Pertubuhan Bantuan Contoh Perak",
  type: "NGO",
  verificationStatus: "REJECTED",
  verificationEvidenceRef: "Synthetic ROS registration PPM-001-08-02012021",
  reviewReason: "The registration number could not be matched in the synthetic registry. Check it and apply again.",
  reviewedAt: REVIEWED,
  createdAt: SUBMITTED,
};

export const MOCK_PENDING_APPLICATION: OrgApplication = {
  ...MOCK_REJECTED_APPLICATION,
  verificationStatus: "PENDING",
  reviewReason: null,
  reviewedAt: null,
};

const applicant = (n: number, displayName: string, email: string) => ({ id: `019a4d00-0000-7000-8000-00000000010${n}`, displayName, email });
const review = (n: number, name: string, type: OrganizationType, who: ApplicationReviewRow["applicant"], ref: string, extra: Partial<ApplicationReviewRow> = {}): ApplicationReviewRow => ({
  id: `019a5100-0000-7000-8000-00000000000${n}`,
  name,
  type,
  verificationStatus: "PENDING",
  verificationEvidenceRef: ref,
  reviewReason: null,
  reviewedAt: null,
  createdAt: SUBMITTED,
  applicant: who,
  ...extra,
});

export const MOCK_REVIEW_QUEUE: ApplicationReviewRow[] = [
  review(1, "Pertubuhan Bantuan Contoh Kedah", "NGO", applicant(1, "Nurul Huda", "nurul@example.com"), "Synthetic ROS registration PPM-002-02-11032022"),
  review(2, "Agensi Bencana Contoh Melaka", "GOVERNMENT_AGENCY", applicant(2, "Kumar Raj", "kumar@example.com"), "Synthetic gazette reference GZT-2024-118"),
  // Approving this one shows the refusal for an applicant who joined another organization meanwhile.
  review(3, "Pertubuhan Bantuan Contoh Perlis", "NGO", applicant(3, "Farah Aziz", "already.member@example.com"), "Synthetic ROS registration PPM-003-09-05062023"),
  // Reviewing this one shows the refusal for an application another administrator already reviewed.
  review(4, "Pertubuhan Bantuan Contoh Johor", "NGO", applicant(4, "Liyana Omar", "reviewed.elsewhere@example.com"), "Synthetic ROS registration PPM-004-01-17022021"),
  review(5, "Pertubuhan Bantuan Contoh Kelantan", "NGO", applicant(5, "Aisyah Rahman", "aisyah@example.com"), "Synthetic ROS registration PPM-001-03-14082020", { verificationStatus: "VERIFIED", reviewReason: "Registration reference checked against the synthetic registry.", reviewedAt: REVIEWED }),
  review(6, "Agensi Bencana Contoh Pahang", "GOVERNMENT_AGENCY", applicant(6, "Zul Hakim", "zul@example.com"), "Synthetic gazette reference GZT-2023-042", { verificationStatus: "VERIFIED", reviewReason: "Gazette reference confirmed.", reviewedAt: REVIEWED }),
  review(7, "Pertubuhan Bantuan Contoh Perak", "NGO", applicant(7, "Siti Mariam", "siti@example.com"), "Synthetic ROS registration PPM-001-08-02012021", { verificationStatus: "REJECTED", reviewReason: "The registration number could not be matched in the synthetic registry.", reviewedAt: REVIEWED }),
];

const LAST_ORG_ADMIN = "An organization needs at least one active ORG_ADMIN";

function assertNotLastAdmin(rows: Member[], id: string) {
  const admins = rows.filter((m) => m.status === "ACTIVE" && m.role === "ORG_ADMIN");
  if (admins.length === 1 && admins[0].id === id) throw conflict(LAST_ORG_ADMIN);
}

/** A name containing "conflict" shows the 409 for an application that already exists. */
export async function mockApply(values: ApplyValues): Promise<OrgApplication> {
  await delay();
  if (values.name.toLowerCase().includes("conflict")) throw conflict("You already have a pending application");
  return { ...MOCK_PENDING_APPLICATION, id: uuid(), name: values.name, type: values.type as OrganizationType, verificationEvidenceRef: values.verificationEvidenceRef, createdAt: now() };
}

/** An email containing "blocked" shows the single generic refusal. */
export async function mockAddMember(values: AddMemberValues): Promise<Member> {
  await delay();
  if (values.email.toLowerCase().includes("blocked")) throw conflict("This account can't be added to the organization");
  const name = values.email.split("@")[0];
  return { id: uuid(), accountId: uuid(), displayName: name.charAt(0).toUpperCase() + name.slice(1), email: values.email, role: values.role as MembershipRole, status: "ACTIVE", volunteerEnabled: false, joinedAt: now(), endedAt: null };
}

export async function mockUpdateMember(rows: Member[], id: string, patch: Pick<Partial<Member>, "role" | "volunteerEnabled">): Promise<Member[]> {
  await delay();
  if (patch.role && patch.role !== "ORG_ADMIN") assertNotLastAdmin(rows, id);
  return rows.map((m) => (m.id === id ? { ...m, ...patch } : m));
}

export async function mockDeactivateMember(rows: Member[], id: string): Promise<Member[]> {
  await delay();
  assertNotLastAdmin(rows, id);
  return rows.map((m) => (m.id === id ? { ...m, status: "INACTIVE", endedAt: now() } : m));
}

export async function mockCreateStock(rows: InventoryItem[], values: StockValues): Promise<InventoryItem> {
  await delay();
  const category = MOCK_CATEGORIES.find((c) => c.id === values.categoryId);
  const location = MOCK_LOCATIONS.find((l) => l.id === values.locationId);
  if (!category) throw new ApiError(400, ["Unknown category"]);
  if (!category.allowedUnits.includes(values.unit)) throw new ApiError(400, [`Unit must be one of: ${category.allowedUnits.join(", ")}`]);
  if (!location) throw new ApiError(400, ["Unknown location"]);
  const name = values.name.trim();
  if (rows.some((r) => r.name.toLowerCase() === name.toLowerCase() && r.category.id === category.id && r.unit === values.unit && r.location.id === location.id)) {
    throw conflict("This organization already has a row for that item, category, unit and location");
  }
  return { id: uuid(), name, category, location, unit: values.unit, availableQuantity: values.availableQuantity, lowStockThreshold: values.lowStockThreshold.trim() || null, updatedAt: now() };
}

/** A quantity of 999 shows the refusal for a row someone else changed first. */
export async function mockUpdateQuantity(rows: InventoryItem[], id: string, availableQuantity: string): Promise<InventoryItem[]> {
  await delay();
  if (availableQuantity === "999") throw conflict("This inventory row was changed by someone else; reload and try again");
  return rows.map((r) => (r.id === id ? { ...r, availableQuantity, updatedAt: now() } : r));
}

export async function mockSetThreshold(rows: InventoryItem[], id: string, lowStockThreshold: string | null): Promise<InventoryItem[]> {
  await delay();
  return rows.map((r) => (r.id === id ? { ...r, lowStockThreshold } : r));
}

export async function mockReview(item: ApplicationReviewRow, decision: "VERIFIED" | "REJECTED", reason: string): Promise<ApplicationReviewRow> {
  await delay();
  if (item.applicant.email.startsWith("reviewed.elsewhere")) throw conflict("Only a PENDING application can be reviewed");
  if (decision === "VERIFIED" && item.applicant.email.startsWith("already.member")) throw conflict("The applicant already belongs to another organization");
  return { ...item, verificationStatus: decision, reviewReason: reason, reviewedAt: now() };
}
