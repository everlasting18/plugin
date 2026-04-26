/**
 * PocketBase Sync — Verify collections and credentials.
 * Chạy: deno run --allow-net pb_migrations/sync_to_pb.ts
 *
 * Trước khi chạy:
 * 1. Import collections từ dashboard: Settings → Import collections
 *    (1_licenses.json → 2_usage.json → 3_user_domains.json)
 * 2. Chuẩn bị env:
 *    PB_URL=...
 *    PB_USER=...
 *    PB_PASS=...
 * 3. Chạy:
 *    deno run --allow-net pb_migrations/sync_to_pb.ts
 */

import "https://deno.land/std@0.224.0/dotenv/load.ts";
import {
  createPocketBaseCollectionClient,
} from "../src/pocketbase/client.ts";

const PB_URL = Deno.env.get("PB_URL") || "https://8qj9xau0f6ama5b.591p.pocketbasecloud.com";
const PB_ADMIN_TOKEN = Deno.env.get("PB_ADMIN_TOKEN") || Deno.env.get("PB_TOKEN") || "";
const PB_USER = Deno.env.get("PB_USER") || Deno.env.get("PB_EMAIL") || "";
const PB_PASS = Deno.env.get("PB_PASS") || Deno.env.get("PB_PASSWORD") || "";

const pbClient = createPocketBaseCollectionClient({
  url: PB_URL,
  token: PB_ADMIN_TOKEN || Deno.args[0] || "",
  identity: PB_USER,
  password: PB_PASS,
});

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log("PocketBase Sync — Verify Collections\n");

  if (!PB_ADMIN_TOKEN && (!PB_USER || !PB_PASS)) {
    console.error("❌ Missing PocketBase credentials.");
    console.error("   Set either PB_ADMIN_TOKEN or PB_USER with PB_PASS.");
    Deno.exit(1);
  }

  // Test auth + collection existence
  try {
    await pbClient.getList("licenses", { page: 1, perPage: 1 });
    await pbClient.getList("usage", { page: 1, perPage: 1 });
    await pbClient.getList("user_domains", { page: 1, perPage: 1 });
    console.log("✅ Auth OK (PB token valid)\n");
  } catch (e) {
    const msg = String(e);
    if (msg.includes("401") || msg.includes("403")) {
      console.error("❌ Invalid API token. Make sure the token has admin access.");
    } else if (msg.includes("404")) {
      console.error("❌ Required collection not found. Import these first via dashboard:");
      console.error("   Settings → Import collections → paste:");
      console.error("   1_licenses.json");
      console.error("   2_usage.json");
      console.error("   3_user_domains.json");
    } else {
      console.error("❌ Auth failed:", msg);
    }
    Deno.exit(1);
  }

  console.log("\n✅ Done! PocketBase credentials and collections are ready.");
  console.log("\nTiếp theo:");
  console.log("  1. Update api/.env với PB credentials:");
  console.log(`     PB_URL=${PB_URL}`);
  if (PB_ADMIN_TOKEN) {
    console.log("     PB_ADMIN_TOKEN=<your API token>");
  } else {
    console.log("     PB_USER=<your pocketbase user>");
    console.log("     PB_PASS=<your pocketbase password>");
  }
  console.log("  2. Restart API server");
  console.log("  3. Create production licenses through Stripe/webhook flow or admin tooling.");
}

main().catch((e) => {
  console.error("Error:", e.message);
  Deno.exit(1);
});
