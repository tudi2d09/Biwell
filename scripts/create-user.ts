import { getDb } from "../src/db/client";
import { createUser } from "../src/server/users";

async function main() {
  const [username, password] = process.argv.slice(2);
  if (!username || !password) {
    console.error("Pemakaian: npm run user:create -- <username> <password>");
    process.exit(1);
  }
  await createUser(await getDb(), username, password);
  console.log(`Akun warung "${username.trim().toLowerCase()}" berhasil dibuat.`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
