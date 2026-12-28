import "server-only";

import { resolveCmsEnv } from "./config";

export const cms = resolveCmsEnv(process.env);
