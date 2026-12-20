import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
type Client = { query(sql:string):Promise<{rows:unknown[]}> };

// Only the disposable current-schema branch uses this check. Keep the old
// eight/nine-migration controllers pinned to their own exact baselines.
export async function verifyG3Schema(admin:Client) {
  const env=process.env;
  const name=env.INVENTORY_TEST_DATABASE!;
  assert.equal(env.NODE_ENV,"test");
  assert.match(name,/^receive_verify_[0-9a-f]{32}$/);
  const runtime=new URL(env.DATABASE_URL!);
  const privileged=new URL(env.INVENTORY_TEST_ADMIN_URL!);
  for(const url of [runtime,privileged]){
    assert.equal(url.hostname,"127.0.0.1");
    assert(url.port && url.port!=="55432" && url.port===runtime.port);
    assert.equal(url.pathname,"/"+name);
    assert(!url.search && !url.hash);
  }
  const migrations=readdirSync("prisma/migrations").filter(n=>/^\d/.test(n)).sort();
  assert.equal(migrations.length,19);
  assert.equal(migrations.at(-6),"20261219000000_audit_history_indexes");
  assert.equal(migrations.at(-5),"20261219010000_catalogue_audit_actions");
  assert.equal(migrations.at(-4),"20261220000000_category_hierarchy");
  assert.equal(migrations.at(-3),"20261221000000_guest_cod");
  assert.equal(migrations.at(-2),"20261222000000_customer_access");
  assert.equal(migrations.at(-1),"20261223000000_online_payments");
  const ledger=await admin.query(`SELECT migration_name,checksum,finished_at IS NOT NULL AND rolled_back_at IS NULL AS ok
    FROM _prisma_migrations ORDER BY migration_name`);
  assert.deepEqual(ledger.rows,migrations.map(migration_name=>({
    migration_name,ok:true,checksum:createHash("sha256").update(readFileSync("prisma/migrations/"+migration_name+"/migration.sql")).digest("hex"),
  })));
  const diff=spawnSync(process.execPath,["node_modules/prisma/build/index.js","migrate","diff",
    "--from-config-datasource","--to-schema","prisma/schema.prisma","--exit-code"],{windowsHide:true,timeout:30000});
  assert.equal(diff.status,0,"Prisma drift check failed");
}
