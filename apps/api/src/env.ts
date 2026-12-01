import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = dirname(fileURLToPath(import.meta.url));
const rootEnvPath = resolve(currentDir, "../../../.env");

// Load monorepo root .env first (covers `npm run dev -w @job-aggregator/api`),
// then allow a local apps/api/.env to override if present.
dotenv.config({ path: rootEnvPath });
dotenv.config();
