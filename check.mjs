import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
  });
  page.on("pageerror", (e) => console.error(e.message));
  page.setDefaultTimeout(6000);
  await page.goto(process.argv[2] || "http://127.0.0.1:5000");
  await page.waitForTimeout(1100);
  await page.screenshot({ path: "home.png" });
  console.log((await page.locator("body").innerText()).slice(0, 350));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "mobile.png" });
  await page.locator("textarea").fill("Photography basics");
  await page.getByText("Generate course").click();
  await page.getByText("Start course").click();
  await page.getByText("Mark complete").click();
  await page.getByText("Completed · Undo").waitFor();
  await page.reload();
  await page.getByText("Completed · Undo").waitFor();
  const pending = page.waitForEvent("download", { timeout: 20000 });
  await page.getByText("Download PDF").click();
  await (await pending).saveAs("recordings/lesson.pdf");
  await page.locator(".back").click();
  page.on("dialog", (dialog) => dialog.accept());
  await page.locator('[aria-label="Delete course"]').click();
  await page.locator(".grid").waitFor();
  console.log("passed");
} finally {
  await browser.close();
}
