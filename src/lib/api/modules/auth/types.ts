import type { paths } from "../../schema";
import type { Json } from "../../types";

export type RegisterBody = Json<paths["/api/v1/auth/register"]["post"]["requestBody"]>;
export type RegisteredAccount = Json<paths["/api/v1/auth/register"]["post"]["responses"][201]>;
export type LoginBody = Json<paths["/api/v1/auth/login"]["post"]["requestBody"]>;
export type Account = Json<paths["/api/v1/auth/me"]["get"]["responses"][200]>;
export type PlatformRole = Account["platformRole"];
