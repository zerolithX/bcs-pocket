import { chromium } from "playwright-core"; // bun add playwright-core, or point at your install
import fs from "node:fs";

const SHOT = new URL("./screenshots/audit", import.meta.url).pathname;
fs.mkdirSync(SHOT, { recursive: true });
const checks = [];
const errors = [];
function check(name, ok, detail = "") {
  checks.push({ name, ok: !!ok, detail: String(detail).slice(0, 200) });
  console.log(`${ok ? "PASS" : "FAIL"} ${name} ${detail}`);
}
const browser = await chromium.launch({
  // executablePath: set to your Chromium/Chrome binary if playwright-core cannot find one
  args: ["--allow-file-access-from-files", "--no-sandbox"],
});
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, offline: true });
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
const shot = async (n) => page.screenshot({ path: `${SHOT}/${n}.png` });
const bodyText = async () => page.locator("body").innerText();

await page.goto(`file://${process.cwd()}/android/app/src/main/assets/index.html`);
await page.waitForSelector("text=Choose your segment", { timeout: 30000 });
let t = await bodyText();
check("cold start offline file:// loads", t.includes("Ready for"));
check("home total 32,963", t.includes("32,963"));
check("home 5 segments text", t.includes("5 segments"));
for (const [label, count] of [["BCS", "5,306"], ["Bank", "6,910"], ["Other Grade 9/10", "12,793"], ["Govt Grade 12-13", "2,083"], ["Govt Grade 14-20", "5,871"]]) {
  const card = page.locator(`button[aria-label^="${label},"]`);
  check(`segment card ${label}`, (await card.count()) === 1 && (await card.first().getAttribute("aria-label")).includes(count.replace(",", "")), await card.first().getAttribute("aria-label").catch(() => ""));
}
await shot("01-home-light");

// dark/light
await page.getByRole("button", { name: /Switch to dark theme/ }).click();
await page.waitForTimeout(400);
check("dark theme", (await page.evaluate(() => document.documentElement.dataset.theme)) === "dark");
await shot("02-home-dark");
await page.getByRole("button", { name: /Switch to light theme/ }).click();
await page.waitForTimeout(300);
check("light theme back", (await page.evaluate(() => document.documentElement.dataset.theme)) === "light");

// every segment loads
for (const label of ["BCS", "Bank", "Other Grade 9/10", "Govt Grade 14-20"]) {
  await page.locator(`button[aria-label^="${label},"]`).first().click();
  await page.waitForTimeout(600);
  t = await bodyText();
  check(`segment loads ${label}`, t.includes(label));
  await page.getByRole("button", { name: "Back", exact: true }).first().click();
  await page.waitForSelector("text=Choose your segment");
}

// Grade 12-13 segment
await page.locator('button[aria-label^="Govt Grade 12-13,"]').first().click();
await page.waitForTimeout(700);
t = await bodyText();
check("grade1213 header count", t.includes("2,083 questions"));
check("chip All grades 2,083", t.includes("All grades · 2,083"));
check("chip Grade 12 · 319", t.includes("Grade 12 · 319"));
check("chip Grade 13 · 1,764", t.includes("Grade 13 · 1,764"));
for (const s of ["বাংলা", "English", "ICT/Computer", "গাণিতিক যুক্তি"]) check(`subject listed ${s}`, t.includes(s));
await shot("03-grade1213-segment");
await page.getByRole("tab", { name: /Grade 13 ·/ }).click();
await page.waitForTimeout(500);
t = await bodyText();
check("grade13 filter subject বাংলা 471", /বাংলা/.test(t) && t.includes("471"));
await shot("04-grade13-filter");

// subject practice
await page.locator('button[aria-label^="বাংলা,"]').first().click();
await page.waitForTimeout(600);
t = await bodyText();
check("setup screen", t.includes("Start quiz"));
await page.getByRole("radio", { name: /^10 questions/ }).click().catch(async () => {
  await page.locator('button[aria-label^="10 questions"]').first().click();
});
await page.getByRole("button", { name: /Start quiz/ }).click();
await page.waitForSelector('ol[aria-label="Quiz questions"] li', { timeout: 20000 });
const qCount = await page.locator('ol[aria-label="Quiz questions"] > li').count();
check("practice 10 questions", qCount === 10, qCount);
t = await bodyText();
check("bracket tags in practice", (t.match(/\[/g) || []).length >= 10, (t.match(/\[/g) || []).length);
const qTexts = await page.locator('ol[aria-label="Quiz questions"] > li').allInnerTexts();
const qHeads = qTexts.map((x) => x.split("\n").slice(0, 3).join(" ").trim());
check("no duplicate questions in set", new Set(qHeads).size === qHeads.length, `${new Set(qHeads).size}/${qHeads.length}`);
await shot("05-grade1213-practice");

// back dialog via native handler
await page.evaluate(() => window.__bcsHandleBack && window.__bcsHandleBack());
await page.waitForSelector('[role="alertdialog"][aria-label="Leave this quiz?"]', { timeout: 5000 });
check("back during test opens leave dialog", true);
await page.getByRole("button", { name: "Keep going" }).click();

// answer all (first option each), submit
for (let i = 1; i <= qCount; i++) {
  await page.locator(`button[aria-label^="Question ${i}, option A:"]`).first().click();
  await page.waitForTimeout(60);
}
await page.getByRole("button", { name: "Submit", exact: true }).first().click();
const submitNow = page.getByRole("button", { name: "Submit now" });
if (await submitNow.isVisible().catch(() => false)) await submitNow.click();
await page.waitForTimeout(1500);
t = await bodyText();
check("result screen", /score|Score|Correct|correct/.test(t), t.slice(0, 120).replace(/\n/g, " "));
await shot("06-result");

// home, reload persistence, history filter
await page.goto(`file://${process.cwd()}/android/app/src/main/assets/index.html`);
await page.waitForSelector("text=Choose your segment");
t = await bodyText();
check("persistence after reload (covered > 0)", !t.includes("Covered 0 /"), t.match(/Covered [^\n]*/)?.[0]);
await page.getByRole("button", { name: /^History/ }).last().click();
await page.waitForTimeout(800);
await page.getByRole("tab", { name: "Grade 12-13", exact: true }).click();
await page.waitForTimeout(800);
t = await bodyText();
check("history filter grade1213 shows session", /Grade 12-13|বাংলা/.test(t) && !/No .*history|nothing/i.test(t), t.slice(0, 160).replace(/\n/g, " "));
await shot("07-history");

// wrong notebook
await page.getByRole("button", { name: /^Wrong/ }).last().click();
await page.waitForTimeout(800);
const wrongChip = page.getByRole("tab", { name: "Grade 12-13", exact: true });
check("wrong notebook chip grade1213 exists", (await wrongChip.count()) >= 1);
await wrongChip.first().click();
await page.waitForTimeout(800);
t = await bodyText();
check("wrong notebook grade1213 loads", t.includes("Govt Grade 12-13") || t.includes("mistakes") || t.includes("Wrong"));
await shot("08-wrong");

// search
await page.getByRole("button", { name: /^Search/ }).last().click();
await page.waitForTimeout(600);
await page.selectOption("#search-segment", "grade1213");
const input = page.locator('input[type="search"], input[placeholder*="Search" i], input').first();
await input.fill("প্রাথমিক");
await page.getByRole("button", { name: "Search", exact: true }).last().click();
await page.waitForTimeout(1500);
t = await bodyText();
check("search grade1213 results", t.includes("Govt Grade 12-13"), t.slice(0, 200).replace(/\n/g, " "));
await shot("09-search");

// exam sets
await page.getByRole("button", { name: /^Home/ }).last().click().catch(() => {});
await page.waitForTimeout(600);
if (!(await bodyText()).includes("Choose your segment")) {
  await page.goto(`file://${process.cwd()}/android/app/src/main/assets/index.html`);
  await page.waitForSelector("text=Choose your segment");
}
await page.locator('button[aria-label^="Govt Grade 12-13,"]').first().click();
await page.waitForTimeout(600);
await page.getByRole("tab", { name: "Exam sets" }).click().catch(async () => {
  await page.getByRole("button", { name: /Exam sets|Exams/ }).first().click();
});
await page.waitForTimeout(800);
const setBtns = page.locator('button[aria-label*="full set,"]');
const setCount = await setBtns.count();
check("exam sets listed", setCount > 10, setCount);
await shot("10-examsets");
await setBtns.first().click();
await page.waitForTimeout(700);
await page.getByRole("button", { name: /Start quiz|Start/ }).first().click();
await page.waitForSelector('ol[aria-label="Quiz questions"] li', { timeout: 20000 });
const examQ = await page.locator('ol[aria-label="Quiz questions"] > li').count();
check("exam set test starts", examQ > 0, examQ);
t = await bodyText();
check("exam set bracket tags", t.includes("["));
await shot("11-examset-test");
await page.evaluate(() => window.__bcsHandleBack && window.__bcsHandleBack());
await page.waitForSelector('[role="alertdialog"][aria-label="Leave this quiz?"]');
await page.getByRole("button", { name: /Save result/ }).click();
await page.waitForTimeout(1500);
t = await bodyText();
check("exam set leave saves result", /score|Score|Correct/.test(t));

check("zero page/console errors", errors.length === 0, errors.join(" | "));
const passed = checks.filter((c) => c.ok).length;
console.log(JSON.stringify({ passed, total: checks.length, failed: checks.filter((c) => !c.ok), errors }, null, 1));
await browser.close();
process.exit(passed === checks.length ? 0 : 1);
