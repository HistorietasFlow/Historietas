import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { loadApplicationModule } from "../helpers/load-application-module.mjs";

test("manifesto mantém o app existente e usa o nome e os ícones do Historietas", () => {
  const { default: manifest } = loadApplicationModule("app/manifest.ts");
  const app = manifest();
  assert.equal(app.id, "/");
  assert.equal(app.start_url, "/");
  assert.equal(app.scope, "/");
  assert.equal(app.name, "Historietas");
  assert.equal(app.short_name, "Historietas");
  assert.deepEqual(app.icons.map(({ src, sizes, purpose }) => [src, sizes, purpose]), [
    ["/pwa-icon-192.png", "192x192", "any"],
    ["/pwa-icon-512.png", "512x512", "any"],
    ["/maskable-icon-512.png", "512x512", "maskable"],
  ]);

  const worker = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");
  for (const icon of app.icons) {
    const png = readFileSync(new URL(`../../public${icon.src}`, import.meta.url));
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes);
    assert.ok(worker.includes(JSON.stringify(icon.src)));
  }
});
