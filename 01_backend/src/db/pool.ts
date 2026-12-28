import "dotenv/config";
import { Pool, types } from "pg";
types.setTypeParser(1082, (value: string) => value);

// Database chính của KMA Overall (Neon)
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});
export const poolDang = new Pool({
  connectionString: process.env.DATABASE_URL_GAME?.replace(
    /[?&]sslmode=[^&]*/,
    "",
  ),
  ssl: { rejectUnauthorized: false },
});
