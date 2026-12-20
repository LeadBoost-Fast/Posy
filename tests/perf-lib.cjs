// Общие помощники замеров скорости (tests/perf*.cjs)
const { chromium, serve, BASE, ROLES, SIZES } = require("./audit-lib.cjs");
// свой вход: страница ждёт только DOM (внешние библиотеки со стенда могут не грузиться)
async function login(br, role, o) {
  serve(); const ctx = await br.newContext({ viewport: SIZES[o.size], isMobile: o.size !== "laptop", hasTouch: o.size !== "laptop" });
  await ctx.route(/cdnjs\.cloudflare\.com/, r => r.abort());
  const pg = await ctx.newPage(), errors = []; pg.on("pageerror", e => errors.push(e.message));
  await pg.addInitScript(() => { try { localStorage.setItem("wlSkip", "1") } catch (e) {} });
  await pg.goto(BASE, { waitUntil: "domcontentloaded" }); await pg.waitForTimeout(900);
  await pg.locator("input[type=email]").first().fill(ROLES[role]); await pg.locator("input[type=password]").first().fill("secret12");
  await pg.locator("form button[type=submit], button:has-text('Войти')").first().click();
  await pg.waitForFunction(() => typeof S !== "undefined" && S, null, { timeout: 25000 }); await pg.waitForTimeout(2500);
  return { ctx, pg, errors };
}
module.exports = { chromium, login };
