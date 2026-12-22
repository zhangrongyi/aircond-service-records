/**
 * 完整流程测试：用真实浏览器在一个临时数据目录里走一遍，不会碰到正式资料。
 * 先执行 npm run build，再执行 npm run e2e。
 */
import { execFileSync, spawn } from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium, type Browser, type Page } from "playwright-core";
import sharp from "sharp";

const PORT = 3111, BASE = `http://localhost:${PORT}`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "records-e2e-"));
process.env.DATA_DIR = dir;
const OUT = process.env.E2E_OUT;

function browserPath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const cache = path.join(os.homedir(), process.platform === "darwin" ? "Library/Caches/ms-playwright" : ".cache/ms-playwright");
  for (const d of fs.existsSync(cache) ? fs.readdirSync(cache).filter((x) => x.startsWith("chromium_headless_shell")) : []) {
    const hit = fs.readdirSync(path.join(cache, d), { recursive: true }).map(String).find((f) => /^(chrome-headless-shell|headless_shell)$/.test(path.basename(f)) && fs.statSync(path.join(cache, d, f)).isFile());
    if (hit) return path.join(cache, d, hit);
  }
  throw new Error("找不到浏览器。请用 CHROME_PATH 指定 Chrome 的位置。");
}
let n = 0;
const ok = (what: string) => console.log(`  ✓ ${++n}. ${what}`);

(async () => {
  const { createUser } = await import("../src/lib/users");
  const boss = createUser(null, { username: "boss", name: "Test Boss", password: "e2e-boss-password", role: "owner" });
  createUser(boss, { username: "tech", name: "Test Tech", password: "e2e-tech-password", role: "technician" });
  const shot = path.join(dir, "shot.jpg");
  await sharp({ create: { width: 3000, height: 2250, channels: 3, background: "#4a6b85" } }).withExif({ IFD3: { GPSLatitude: "3/1 5/1 0/1" } }).jpeg().toFile(shot);

  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { env: { ...process.env, PUBLIC_BASE_URL: "" }, stdio: ["ignore", "ignore", "inherit"] });
  let stopping = false;
  server.on("exit", () => { if (!stopping) { console.error(`测试服务器无法启动，端口 ${PORT} 可能被占用`); process.exit(1); } });
  let browser: Browser | undefined;
  try {
    const b = (browser = await chromium.launch({ executablePath: browserPath() }));
    for (let i = 0; i < 100; i++) { if (await fetch(BASE + "/login").then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 150)); }
    const problems: string[] = [];
    const open = async (width: number, user?: string) => {
      const ctx = await b.newContext({ viewport: { width, height: 800 }, isMobile: width < 500, hasTouch: width < 500, baseURL: BASE });
      ctx.setDefaultTimeout(6000);
      const page = await ctx.newPage();
      page.on("pageerror", (e) => problems.push(e.message));
      page.on("dialog", (d) => void d.accept());
      if (user) {
        await page.goto("/login");
        await page.getByLabel("Username").fill(user); await page.getByLabel("Password").fill(`e2e-${user}-password`);
        await page.getByRole("button", { name: "Sign in" }).click(); await page.waitForURL(BASE + "/");
      }
      return page;
    };
    const saved = (p: Page) => p.getByRole("status").getByText("Saved", { exact: true }).or(p.getByText("Saved", { exact: true })).first().waitFor();
    const photo = async (p: Page, name: string) => {
      const done = p.waitForResponse((r) => r.url().includes("/photos") && r.request().method() === "POST");
      await p.locator(`input[aria-label="Take photo: ${name}"]`).setInputFiles(shot);
      assert.equal((await done).status(), 200);
      await p.getByRole("button", { name: `View photo: ${name}` }).first().waitFor();
    };
    const next = async (p: Page) => { await p.getByRole("button", { name: "Next step" }).click(); };

    const anon = await open(1200);
    await anon.goto("/vehicles"); assert.ok(anon.url().endsWith("/login"));
    ok("未登录时不能进入后台");

    const tech = await open(375, "tech");
    await tech.goto("/new");
    await tech.getByLabel("Plate number").fill("vab 1234"); await tech.getByRole("button", { name: "Find vehicle" }).click();
    await tech.getByLabel("Make", { exact: true }).fill("Honda"); await tech.getByLabel("Model", { exact: true }).fill("Civic");
    await tech.getByLabel("VIN / chassis no.").fill("e2etestvin987654");
    await tech.getByLabel("Name", { exact: true }).fill("First Owner"); await tech.getByLabel("Phone (WhatsApp)").fill("012-345 6789");
    await tech.getByRole("button", { name: "Start check-in" }).click(); await tech.waitForURL(/\/jobs\//);
    const jobUrl = tech.url().split("?")[0], jobId = jobUrl.split("/").pop()!;
    ok("新车建单");

    await tech.getByRole("button", { name: "Not cold enough" }).click();
    for (const s of ["Front", "Rear", "Left side"]) await photo(tech, s);
    await tech.getByRole("button", { name: "Can't take this photo" }).click();
    await tech.getByLabel("Reason").fill("Parked beside a wall");
    await next(tech);
    await photo(tech, "Engine bay before");
    await tech.getByLabel("Vent temperature").fill("14.5");
    await tech.getByRole("radiogroup", { name: "Condenser", exact: true }).getByRole("radio", { name: "Needs repair" }).click();
    await tech.getByRole("textbox", { name: "Note: Condenser" }).fill("Leaking corner");
    await tech.getByRole("button", { name: "Refrigerant leak" }).click();
    await next(tech);
    await tech.getByRole("button", { name: "Condenser replacement" }).click();
    await tech.getByRole("button", { name: "Add part" }).click();
    await tech.getByLabel("Part", { exact: true }).fill("Condenser"); await tech.getByLabel(/^Warranty/).fill("6");
    await saved(tech); await photo(tech, "Old part");
    await next(tech); await saved(tech);
    ok("手机上填写登记、诊断、维修，并上传照片");

    await tech.getByRole("button", { name: "Preview report" }).click(); await tech.waitForURL(/\/report$/);
    await tech.getByText("Complete these before publishing").waitFor();
    assert.equal(await tech.getByRole("button", { name: "Publish report" }).count(), 0);
    const refused = await tech.request.post(`/api/jobs/${jobId}/publish`, { headers: { Origin: BASE } });
    assert.equal(refused.status(), 409);
    ok("资料不完整时不能发布");

    await tech.getByRole("link", { name: "Photo: Engine bay after" }).click();
    await photo(tech, "Engine bay after");
    await tech.getByLabel("Vent temperature").fill("5.5"); await tech.getByLabel("Result in one sentence").fill("Cold air is back.");
    await tech.context().setOffline(true);
    await tech.getByLabel(/^Care advice/).fill("Written while offline"); await tech.getByText("Not saved. Retrying…").waitFor();
    await tech.context().setOffline(false); await saved(tech);
    ok("断网时保留内容，恢复后自动保存");

    await tech.getByRole("button", { name: "Preview report" }).click();
    await tech.getByRole("button", { name: "Publish report" }).click();
    const link = new URL(await tech.locator("#report-url").inputValue()).pathname;
    const wa = await tech.getByRole("link", { name: "Send on WhatsApp" }).getAttribute("href");
    assert.match(wa!, /^https:\/\/wa\.me\/60123456789\?text=/); assert.ok(decodeURIComponent(wa!).includes(link));
    ok("发布，并生成 WhatsApp 消息");

    const guest = await open(375);
    const res = await guest.goto(link);
    assert.equal(res!.status(), 200); assert.match(res!.headers()["x-robots-tag"], /noindex/); assert.equal(res!.headers()["referrer-policy"], "no-referrer");
    const html = await res!.text();
    for (const secret of ["60123456789", "345 6789", "E2ETESTVIN987654"]) assert.ok(!html.includes(secret), `报告泄露了 ${secret}`);
    for (const text of ["Cold air is back.", "Leaking corner", "Written while offline", "Parked beside a wall", "Refrigerant leak"]) await guest.getByText(text).first().waitFor();
    assert.ok(await guest.evaluate(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0)));
    await guest.getByRole("button", { name: "View photo: Front" }).click(); await guest.getByRole("dialog").waitFor(); await guest.keyboard.press("Escape");
    await guest.goto(link + "?lang=zh"); await guest.getByText("我们查到什么").waitFor();
    await guest.goto(link + "?lang=ms"); await guest.getByText("Apa yang kami temui").waitFor();
    ok("客户免登录查看三语报告，看不到电话和完整 VIN");

    await guest.goto(link + "?lang=en");
    const src = await guest.locator('img[alt="Front"]').getAttribute("src"), photoId = src!.match(/photos\/([\w-]+)/)![1];
    const full = await guest.request.get(src!.split("?")[0]); assert.equal(full.status(), 200);
    assert.equal((await sharp(await full.body()).metadata()).exif, undefined);
    assert.equal((await guest.request.get(`/api/photos/${photoId}`)).status(), 401);
    assert.equal((await guest.request.get(`/api/r/wrong-token/photos/${photoId}`)).status(), 404);
    ok("照片需要登录或有效链接，且没有 GPS 信息");

    for (const [m, u] of [["delete", `/api/jobs/${jobId}`], ["delete", `/api/jobs/${jobId}/link`], ["post", "/api/users"]] as const)
      assert.equal((await tech.request[m](u, { headers: { Origin: BASE }, data: {} })).status(), 403, u);
    assert.equal((await tech.request.patch(`/api/jobs/${jobId}`, { headers: { Origin: "https://evil.example" }, data: { job: { conclusion: "x" } } })).status(), 403);
    await tech.goto("/settings"); assert.equal(tech.url(), BASE + "/");
    ok("技师不能使用老板功能，其他网站不能代为操作");

    await tech.goto("/new?plate=VAB1234"); await tech.getByText("This car has been here before").waitFor();
    await tech.getByRole("button", { name: "Start check-in" }).click(); await tech.waitForURL(/\/jobs\//);
    await tech.getByText("Under warranty").waitFor();
    await tech.goto(tech.url().split("?")[0] + "?step=diagnosis");
    await tech.getByRole("button", { name: "Refrigerant leak" }).click(); await tech.getByText("Repeat fault").waitFor(); await saved(tech);
    ok("同一车牌再次到店：显示历史、保修和重复故障");

    const owner = await open(1200, "boss");
    await owner.goto(`/jobs/${jobId}/report`); await owner.getByRole("button", { name: "Turn off link" }).click(); await owner.getByText("Link is turned off").waitFor();
    assert.equal((await guest.goto(link))!.status(), 404); await guest.getByText("This report is not available").waitFor();
    assert.equal((await guest.request.get(`${src}`)).status(), 404);
    await owner.getByRole("button", { name: "Create new link" }).click(); await owner.locator("#report-url").waitFor();
    const link2 = new URL(await owner.locator("#report-url").inputValue()).pathname;
    assert.notEqual(link2, link); assert.equal((await guest.goto(link2))!.status(), 200);
    ok("老板停用链接后立即失效，可以生成新链接");

    if (OUT) { const p = await open(1200); await p.goto(link2, { waitUntil: "networkidle" }); await p.pdf({ path: path.join(OUT, "e2e.pdf"), preferCSSPageSize: true }); }
    execFileSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/backup.ts"], { env: { ...process.env, BACKUP_DIR: path.join(dir, "bk") } });
    const bk = path.join(dir, "bk", fs.readdirSync(path.join(dir, "bk"))[0]);
    assert.ok(fs.existsSync(path.join(bk, "records.db")) && fs.readdirSync(path.join(bk, "uploads", jobId)).length >= 12);
    ok("备份包含数据库和照片");
    assert.deepEqual(problems, []);
    console.log("全部通过");
  } finally { stopping = true; await browser?.close(); server.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
})().catch((e) => { console.error(e); process.exit(1); });
