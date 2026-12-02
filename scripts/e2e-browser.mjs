// ---------------------------------------------------------------------
// End-to-end browser test of both user journeys, using the installed
// Google Chrome (playwright-core, headless). Real forms, real Server
// Actions, real Supabase.
//
//   npm run test:e2e -- [baseUrl] [--screenshots=<dir>]
//
// Accounts come from .env.test.local (see scripts/smoke-live.mjs). The
// organiser account must have been promoted once. Each run creates one
// workshop titled "[E2E test] …" and marks it completed at the end.
// ---------------------------------------------------------------------
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { chromium } from "playwright-core";
import QRCode from "qrcode";

const args = process.argv.slice(2);
const BASE = (args.find((a) => !a.startsWith("--")) ?? "http://localhost:3000").replace(/\/$/, "");
const SHOTS = args.find((a) => a.startsWith("--screenshots="))?.split("=")[1];
const { SMOKE_EMAIL, SMOKE_PASSWORD, ORG_EMAIL, ORG_PASSWORD } = process.env;

let failures = 0;
let step = 0;
const ok = (cond, msg) => {
  step++;
  console.log(`${cond ? "ok" : "NOT OK"} ${step} - ${msg}`);
  if (!cond) failures++;
};

/** UK local date/time strings for an instant (what an organiser would type). */
function ukParts(date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/London", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    }).formatToParts(date).map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

const browser = await chromium.launch({ channel: "chrome", headless: true });

/**
 * A short video (Y4M) of a QR code, used as Chrome's fake camera so the
 * in-app scanner can be tested end to end. Black modules on white, centred.
 */
function qrVideo(text) {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const n = qr.modules.size, size = 480, scale = Math.floor(size / (n + 8)), offset = Math.floor((size - n * scale) / 2);
  const y = Buffer.alloc(size * size, 235);
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++)
      if (qr.modules.get(r, c))
        for (let dy = 0; dy < scale; dy++) y.fill(16, (offset + r * scale + dy) * size + offset + c * scale, (offset + r * scale + dy) * size + offset + (c + 1) * scale);
  const chroma = Buffer.alloc((size / 2) * (size / 2) * 2, 128);
  const frame = Buffer.concat([Buffer.from("FRAME\n"), y, chroma]);
  const file = join(tmpdir(), `wc-qr-${process.pid}.y4m`);
  writeFileSync(file, Buffer.concat([Buffer.from(`YUV4MPEG2 W${size} H${size} F10:1 Ip A1:1 C420jpeg\n`), ...Array(10).fill(frame)]));
  return file;
}
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });

async function loginAs(email, password, expectPath) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } }); // phone-sized
  const page = await context.newPage();
  page.on("dialog", (d) => d.accept()); // confirm() prompts
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  // Wait until we have actually left /login, then check where we landed.
  await page.waitForURL((u) => u.pathname !== "/login" && u.pathname.startsWith(expectPath), { timeout: 20_000 });
  return page;
}

try {
  // ------------------------------------------------------------ password reset (no real emails are sent)
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const anon = await context.newPage();
    await anon.goto(`${BASE}/login`);
    await anon.getByRole("link", { name: "Forgot password?" }).click();
    await anon.waitForURL(/\/forgot-password$/);
    await anon.getByRole("button", { name: "Send reset link" }).click();
    await anon.getByText("Enter a valid email address.").waitFor();
    ok(true, "login links to 'Forgot password?', which validates the email");
    await anon.goto(`${BASE}/forgot-password?error=link`);
    ok(await anon.getByText("That link has expired or was already used").isVisible(), "an expired reset link explains what to do");
    await anon.goto(`${BASE}/reset-password`);
    ok(new URL(anon.url()).pathname === "/login", "choosing a new password requires the session from the email link");
    await context.close();
  }

  // ------------------------------------------------------------ organiser
  const org = await loginAs(ORG_EMAIL, ORG_PASSWORD, "/");
  if (!new URL(org.url()).pathname.startsWith("/organiser")) {
    console.log(`Organiser test account is not an organiser yet. Run in the Supabase SQL editor:\n  select public.promote_to_organiser('${ORG_EMAIL}');`);
    process.exit(2);
  }
  ok(true, "organiser logs in through the login form and lands on /organiser");

  // validation: empty form
  await org.goto(`${BASE}/organiser/workshops/new`);
  await org.getByRole("button", { name: "Publish workshop" }).click();
  await org.getByText("Title must be at least 3 characters.").waitFor();
  ok(true, "empty workshop form shows validation errors");

  // create a published workshop happening now
  const start = new Date(Date.now() - 5 * 60_000);
  const end = new Date(start.getTime() + 60 * 60_000);
  const s = ukParts(start);
  const e = ukParts(end);
  const title = `[E2E test] SQL JOINs ${s.date} ${s.time} #${Math.random().toString(36).slice(2, 6)}`;
  await org.getByLabel("Title", { exact: true }).fill(title);
  await org.getByLabel(/Description/).fill("Automated end-to-end test workshop.");
  await org.getByLabel("Date").fill(s.date);
  await org.getByLabel("Start time").fill(s.time);
  await org.getByLabel("End time").fill(e.date === s.date ? e.time : "23:59");
  await org.getByLabel("Location").fill("Room E2E");
  await org.getByLabel(/Focus topics/).fill("SQL JOINs, GROUP BY");
  await org.getByRole("button", { name: "Publish workshop" }).click();
  await org.waitForURL(/\/organiser\/workshops\/[0-9a-f-]{36}\?created=1/);
  const workshopId = org.url().match(/workshops\/([0-9a-f-]{36})/)[1];
  ok(await org.getByText("Workshop published.").isVisible(), "organiser creates and publishes a workshop through the form");

  await org.getByRole("link", { name: "Show check-in QR" }).click();
  await org.waitForURL(/\/qr$/);
  const qrUrl = await org.locator("p.font-mono").innerText();
  const token = qrUrl.match(/check-in\/([0-9a-f-]{36})/)?.[1];
  ok(Boolean(token) && (await org.locator("svg").count()) > 0, `QR page shows a QR code (${qrUrl})`);
  ok(await org.getByText("Waiting for the first scan…").isVisible(), "live counter on the QR page starts at 0");
  await shot(org, "organiser-qr");

  // ------------------------------------------------------------ student
  const stu = await loginAs(SMOKE_EMAIL, SMOKE_PASSWORD, "/dashboard");
  ok(true, "student logs in through the login form and lands on /dashboard");

  await stu.goto(`${BASE}/reset-password`);
  await stu.getByLabel("New password", { exact: true }).fill("one-password-1");
  await stu.getByLabel("Confirm new password").fill("another-password-2");
  await stu.getByRole("button", { name: "Save new password" }).click();
  await stu.getByText("The passwords don't match.").waitFor();
  await stu.getByLabel("New password", { exact: true }).fill(SMOKE_PASSWORD);
  await stu.getByLabel("Confirm new password").fill(SMOKE_PASSWORD);
  await stu.getByRole("button", { name: "Save new password" }).click();
  await stu.getByText("Choose a password that's different from your current one.").waitFor();
  ok(true, "new-password form checks the passwords match and reaches Supabase (same password rejected, nothing changed)");

  await stu.goto(`${BASE}/organiser/workshops/${workshopId}/insights`);
  ok(new URL(stu.url()).pathname === "/dashboard", "student opening an organiser page is sent to their dashboard");

  // Request organiser access (the test student may already have a pending request from an earlier run).
  await stu.goto(`${BASE}/dashboard`);
  await stu.getByRole("link", { name: "Request organiser access" }).click();
  await stu.waitForURL(/\/organiser-access$/);
  if (await stu.getByRole("button", { name: "Send request" }).isVisible()) {
    await stu.getByLabel("Your role and the workshops you run").fill("staff");
    await stu.getByRole("button", { name: "Send request" }).click();
    await stu.getByText("Tell us a little more (at least 10 characters).").waitFor();
    await stu.getByLabel("Your role and the workshops you run").fill("[E2E test] I run the weekly SQL drop-in");
    await stu.getByRole("button", { name: "Send request" }).click();
    await stu.getByText("Request sent").waitFor();
  }
  ok(
    (await stu.getByText(/Request (sent|waiting for approval)/).isVisible()) && !(await stu.getByRole("button", { name: "Send request" }).isVisible()),
    "student can request organiser access once; it stays pending until an admin approves",
  );
  const stillStudent = await stu.goto(`${BASE}/organiser`).then(() => new URL(stu.url()).pathname === "/dashboard");
  ok(stillStudent, "a pending request gives no organiser access");

  // In-app scanner: a second Chrome whose camera "sees" this workshop's QR code,
  // logged in as the same student (no second login).
  const camera = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${qrVideo(qrUrl)}`],
  });
  const scanCtx = await camera.newContext({ viewport: { width: 390, height: 844 }, permissions: ["camera"], storageState: await stu.context().storageState() });
  const scan = await scanCtx.newPage();
  await stu.goto(`${BASE}/dashboard`);
  ok(await stu.getByRole("link", { name: "Scan QR code" }).isVisible(), "student dashboard has a Scan QR code button");
  await scan.goto(`${BASE}/scan`);
  await scan.waitForURL(/\/check-in\//, { timeout: 20_000 });
  await scan.getByRole("heading", { name: "You're checked in" }).waitFor();
  ok(true, "in-app scanner reads the QR code from the camera and checks the student in, with no second login");
  await shot(scan, "student-check-in");
  await camera.close();
  // The projected QR page (still open in the organiser's tab) polls every few seconds.
  const liveName = await org
    .getByRole("list", { name: "Latest arrivals" })
    .getByText("Smoke S.")
    .waitFor({ timeout: 15_000 })
    .then(() => true, () => false);
  ok(liveName && (await org.getByRole("region", { name: "Live check-ins" }).getByText("1", { exact: true }).isVisible()),
    "QR page counter updates live to 1 and shows 'Smoke S.' without a reload");
  await shot(org, "organiser-qr-live");
  await stu.goto(`${BASE}/check-in/${token}`);
  ok(await stu.getByRole("heading", { name: "Already checked in" }).isVisible(), "scanning again says 'Already checked in'");

  await stu.goto(`${BASE}/workshops/${workshopId}`);
  ok(
    (await stu.getByRole("link", { name: ORG_EMAIL.toLowerCase() }).getAttribute("href")) === `mailto:${ORG_EMAIL.toLowerCase()}`,
    "workshop page shows the organiser's contact email (pre-filled on the form)",
  );
  await stu.getByRole("link", { name: "Give feedback" }).click();
  await stu.waitForURL(/\/feedback$/);

  await stu.getByRole("button", { name: "Submit feedback" }).click();
  await stu.getByText("Choose a rating from 1 to 5.").waitFor();
  ok(true, "feedback without a rating shows a validation error");

  await stu.locator('input[name="rating"][value="4"]').check({ force: true });
  await stu.getByLabel(/Comments/).fill("Clear examples. More practice on JOINs please.");
  await stu.getByRole("button", { name: "Submit feedback" }).click();
  await stu.getByText("Thanks for your feedback!").waitFor();
  ok(true, "student submits a 4/5 rating with a comment");

  await stu.locator('input[name="confidenceBefore"][value="2"]').check({ force: true });
  await stu.locator('input[name="confidenceAfter"][value="4"]').check({ force: true });
  await stu.locator('input[name="topic"][value="SQL JOINs"]').check({ force: true });
  await stu.getByRole("button", { name: "Save Learning Pulse" }).click();
  await stu.getByText("Learning Pulse saved. Thank you!").waitFor();
  await stu.reload();
  ok(await stu.getByText("+2.0").isVisible(), "Learning Pulse saved: before 2, now 4, change +2.0");
  await shot(stu, "student-feedback-done");

  // two requests: one to fulfil via the insights loop, one via the request card
  for (const [topic, text] of [
    ["SQL JOINs", "Could you share practice exercises on LEFT and INNER JOINs?"],
    ["GROUP BY", "A worked example of GROUP BY with HAVING would help."],
  ]) {
    await stu.goto(`${BASE}/workshops/${workshopId}/request`);
    await stu.locator(`input[name="topic"][value="${topic}"]`).check({ force: true });
    await stu.getByLabel("What would help you?").fill(text);
    await stu.getByRole("button", { name: "Send request" }).click();
    await stu.waitForURL(/\/requests\?sent=1/);
  }
  ok((await stu.getByText("Pending").count()) >= 2, "student sends two resource requests; both show as Pending");

  // ------------------------------------------------------------ organiser: insights → follow-up
  await org.goto(`${BASE}/organiser/workshops/${workshopId}/insights`);
  const needsRow = org.getByRole("row", { name: /SQL JOINs/ });
  ok(await needsRow.isVisible(), "insights list SQL JOINs as a learning need");
  ok(await org.getByText("4.0").first().isVisible(), "insights show the 4.0 average rating");
  ok(await org.getByText("+2.0").first().isVisible(), "insights show +2.0 average confidence change");
  ok(await org.getByText("Clear examples. More practice on JOINs please.").isVisible(), "comment shown (without student name)");
  await shot(org, "organiser-insights");

  // hide an off-topic comment, then show it again (the rating keeps counting)
  await org.getByRole("button", { name: "Hide comment" }).click();
  await org.getByText("Hidden comments (1)").waitFor();
  ok(
    !(await org.getByText("Clear examples. More practice on JOINs please.").isVisible()) && (await org.getByText("4.0").first().isVisible()),
    "organiser hides a comment; the 4.0 rating still counts",
  );
  await org.getByText("Hidden comments (1)").click();
  await org.getByRole("button", { name: "Show comment again" }).click();
  await org.getByText("Hidden comments (1)").waitFor({ state: "detached" });
  ok(await org.getByText("Clear examples. More practice on JOINs please.").isVisible(), "organiser shows the comment again");

  await needsRow.getByRole("link", { name: "Share resource" }).click();
  await org.waitForURL(/follow-up\?topic=SQL/);
  const share = org.locator("#share");
  ok((await share.getByLabel(/^Topic/).inputValue()) === "SQL JOINs", "Share resource pre-fills the topic");
  ok(await share.getByRole("checkbox").isChecked(), "'also fulfil the 1 open request' is offered and ticked");
  await share.getByLabel("Title", { exact: true }).fill("SQL JOINs practice set");
  await share.getByLabel("Link", { exact: true }).fill("https://www.w3schools.com/sql/sql_join.asp");
  await share.getByRole("button", { name: "Share resource" }).click();
  await org.getByText(/1 matching request was marked as fulfilled/).waitFor();
  ok(true, "sharing a resource for the topic fulfils the matching open request");

  await org.reload();
  const groupBy = org.locator("li", { hasText: "A worked example of GROUP BY" }).first();
  await groupBy.getByText("Respond to this request").click();
  await groupBy.getByRole("button", { name: "Mark as in progress" }).click();
  await org.waitForLoadState("networkidle");
  await org.reload();
  const groupBy2 = org.locator("li", { hasText: "A worked example of GROUP BY" }).first();
  ok(await groupBy2.getByText("In progress").isVisible(), "organiser marks the GROUP BY request in progress");
  await groupBy2.getByText("Respond to this request").click();
  await groupBy2.getByRole("button", { name: "Mark as fulfilled" }).click();
  await groupBy2.getByText("Share a resource or write a short note").waitFor();
  ok(true, "fulfilling with nothing filled in is rejected");
  await groupBy2.getByLabel(/Note to the student/).fill("We'll cover GROUP BY with HAVING at the start of next week's session.");
  await groupBy2.getByRole("button", { name: "Mark as fulfilled" }).click();
  await org.getByText("Request fulfilled. The student can now see your response").waitFor();
  ok(true, "organiser fulfils the GROUP BY request with a note");
  await shot(org, "organiser-follow-up");

  // ------------------------------------------------------------ student sees the loop closed
  await stu.goto(`${BASE}/requests`);
  const mine = stu.locator("li", { hasText: title }); // this run's requests only (earlier runs may leave others)
  ok(await mine.getByRole("link", { name: /SQL JOINs practice set/ }).first().isVisible(), "student sees the shared resource on the fulfilled request");
  ok(await mine.getByText("We'll cover GROUP BY with HAVING").isVisible(), "student sees the organiser's note");
  await shot(stu, "student-requests");
  await stu.goto(`${BASE}/dashboard`);
  ok(
    await stu.getByRole("region", { name: "Resources for topics you asked about" }).getByText("SQL JOINs practice set").first().isVisible(),
    "dashboard lists the resource under 'Resources for topics you asked about'",
  );
  await shot(stu, "student-dashboard");

  // ------------------------------------------------------------ organiser: dashboard, drafts, completion
  await org.goto(`${BASE}/organiser`);
  ok(await org.getByText("Outstanding requests").isVisible(), "organiser dashboard renders insights");
  await shot(org, "organiser-dashboard");

  await org.getByRole("link", { name: "Report" }).click();
  await org.waitForURL(/\/organiser\/report$/);
  const reportOk =
    (await org.getByRole("heading", { name: "Impact report" }).isVisible()) &&
    (await org.getByText("Students reached").isVisible()) &&
    (await org.getByRole("link", { name: title }).isVisible());
  await org.getByRole("link", { name: "Last 30 days" }).click();
  await org.waitForURL(/period=30d/);
  ok(reportOk && (await org.getByRole("link", { name: title }).isVisible()), "impact report lists this workshop, also for the last 30 days");
  const csvRes = await org.request.get(`${BASE}/organiser/report/csv?period=30d`);
  const csv = await csvRes.text();
  ok(
    csvRes.ok() && csvRes.headers()["content-type"].startsWith("text/csv") && csv.startsWith("Date,Workshop,Status,Checked in") && csv.includes(title),
    "report CSV downloads with a header row and this workshop",
  );
  await shot(org, "organiser-report");

  // ------------------------------------------------------------ plan a follow-up from learning needs
  await org.goto(`${BASE}/organiser`);
  await org.getByRole("link", { name: "Plan a follow-up workshop on SQL JOINs" }).click();
  await org.waitForURL(/\/organiser\/workshops\/new\?topic=/);
  ok(
    (await org.getByLabel("Title", { exact: true }).inputValue()) === "Follow-up: SQL JOINs" &&
      (await org.getByLabel("Focus topics").inputValue()) === "SQL JOINs",
    "'Plan follow-up' on the dashboard pre-fills a workshop on that topic",
  );
  const followUpTitle = `[E2E test] Follow-up: SQL JOINs #${Math.random().toString(36).slice(2, 6)}`;
  const tomorrow = ukParts(new Date(Date.now() + 24 * 60 * 60 * 1000));
  await org.getByLabel("Title", { exact: true }).fill(followUpTitle);
  await org.getByLabel("Date").fill(tomorrow.date);
  await org.getByLabel("Start time").fill("10:00");
  await org.getByLabel("End time").fill("11:00");
  await org.getByLabel("Location").fill("Room E2E");
  await org.getByRole("button", { name: "Publish workshop" }).click();
  await org.waitForURL(/\/organiser\/workshops\/[0-9a-f-]{36}\?created=1/);
  const followUpId = org.url().match(/workshops\/([0-9a-f-]{36})/)[1];

  await stu.goto(`${BASE}/dashboard`);
  const forYou = stu.getByRole("region", { name: "Workshops on topics you asked about" });
  ok(
    (await forYou.getByText(followUpTitle).isVisible()) && (await forYou.getByText("You asked about SQL JOINs").first().isVisible()),
    "student who asked about SQL JOINs sees the follow-up workshop on their dashboard",
  );
  await shot(stu, "student-dashboard-follow-up");

  // Cancel it so real students don't see a test workshop as upcoming.
  await org.goto(`${BASE}/organiser/workshops/${followUpId}`);
  await org.getByRole("button", { name: "Cancel workshop" }).click();
  await org.getByText("Students see this workshop as cancelled.").waitFor();

  await org.goto(`${BASE}/organiser/workshops/new`);
  await org.getByLabel("Title", { exact: true }).fill("[E2E test] Draft to delete");
  await org.getByLabel("Date").fill(s.date);
  await org.getByLabel("Start time").fill("09:00");
  await org.getByLabel("End time").fill("10:00");
  await org.getByLabel("Location").fill("Nowhere");
  await org.getByRole("button", { name: "Save as draft" }).click();
  await org.waitForURL(/created=1/);
  await org.getByRole("button", { name: "Delete draft" }).click();
  await org.waitForURL((u) => u.pathname === "/organiser/workshops");
  // The URL can change before the list replaces the draft's page, so wait for the title to go.
  const gone = await org.getByText("[E2E test] Draft to delete").first()
    .waitFor({ state: "hidden", timeout: 10_000 }).then(() => true, () => false);
  ok(gone, "organiser saves a draft and deletes it");

  await org.goto(`${BASE}/organiser/workshops/${workshopId}`);
  await org.getByRole("button", { name: "Mark as completed" }).click();
  await org.getByText("This workshop has finished.").waitFor();
  ok(true, "organiser marks the workshop completed");
} catch (error) {
  failures++;
  console.log(`NOT OK - unexpected error: ${error.message.split("\n")[0]}`);
} finally {
  await browser.close();
}

console.log(failures ? `\n${failures} check(s) FAILED` : `\nALL ${step} END-TO-END CHECKS PASSED`);
process.exit(failures ? 1 : 0);
