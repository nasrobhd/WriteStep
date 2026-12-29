import { test, expect, type Page } from "@playwright/test";
async function begin(page: Page) {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Start Learning", exact: true })
    .click();
  await expect(page.getByRole("button", { name: /^Task 2\b/ })).toBeDisabled();
  await page.getByRole("button", { name: /^Task 1\b/ }).click();
  await page.getByRole("button", { name: "Start Brainstorming" }).click();
  await expect(page.locator(".alert")).toContainText("Enter a topic");
  await page.getByLabel("My topic").fill("The importance of reading");
  await page.getByRole("button", { name: "Start Brainstorming" }).click();
}
async function writeTask(page: Page, number: number) {
  if (number > 1) {
    await page.getByLabel("My topic").fill(`My topic for task ${number}`);
    await page.getByRole("button", { name: "Start Brainstorming" }).click();
  }
  await page.getByLabel("Idea 1", { exact: true }).fill("New ideas from books");
  await page.getByRole("button", { name: "Go to Drafting" }).click();
  await page
    .getByLabel("Topic Sentence", { exact: true })
    .fill("Reading matters to me.");
  await page
    .getByLabel("Supporting sentence 1", { exact: true })
    .fill("Books teach me new ideas.");
  await page
    .getByLabel("Concluding Sentence", { exact: true })
    .fill("I make time for reading.");
  await page.getByRole("button", { name: "Go to Revising" }).click();
  await page.getByRole("button", { name: "Go to Editing" }).click();
  await page.getByRole("button", { name: "Complete Editing" }).click();
}
test("complete learning workflow, recursive editing, persistence, optional library, and independent practice", async ({
  page,
  context,
}) => {
  await begin(page);
  await page
    .getByLabel("Idea 1", { exact: true })
    .fill("Books introduce ideas");
  await page.getByRole("button", { name: "Add idea", exact: true }).click();
  await page
    .getByLabel("Idea 2", { exact: true })
    .fill("I read in the evening");
  await page.getByRole("button", { name: "Move idea 2 up" }).click();
  await expect(page.getByLabel("Idea 1", { exact: true })).toHaveValue(
    "I read in the evening",
  );
  await page.getByRole("button", { name: "Delete idea 2" }).click();
  await expect(page.getByLabel("Idea 2", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Go to Drafting" }).click();
  await page
    .getByLabel("Topic Sentence", { exact: true })
    .fill("Reading is important.");
  await page
    .getByLabel("Supporting sentence 1", { exact: true })
    .fill("It introduces new ideas.");
  await page
    .getByRole("button", { name: "Add supporting sentence", exact: true })
    .click();
  await page
    .getByLabel("Supporting sentence 2", { exact: true })
    .fill("It gives me new words.");
  await page
    .getByRole("button", { name: "Move supporting sentence 2 up" })
    .click();
  await expect(
    page.getByLabel("Supporting sentence 1", { exact: true }),
  ).toHaveValue("It gives me new words.");
  await page
    .getByRole("button", { name: "Delete supporting sentence 2" })
    .click();
  await page
    .getByLabel("Concluding Sentence", { exact: true })
    .fill("I enjoy reading.");
  await page
    .getByRole("button", { name: "View whole paragraph", exact: true })
    .click();
  const paragraph =
    "    Reading matters to me. Books introduce new ideas. I enjoy reading.";
  await page.getByLabel("Whole paragraph").fill(paragraph);
  await page.getByRole("button", { name: "View paragraph components" }).click();
  await expect(page.getByLabel("Topic Sentence", { exact: true })).toHaveValue(
    "    Reading matters to me. ",
  );
  await page
    .getByRole("button", { name: "View whole paragraph", exact: true })
    .click();
  await expect(page.getByLabel("Whole paragraph")).toHaveValue(paragraph);
  await page.getByRole("button", { name: "Go to Revising" }).click();
  await page
    .getByLabel(
      "Does my topic sentence clearly introduce the main idea of my paragraph?",
    )
    .check();
  await page.getByRole("button", { name: "Go to Editing" }).click();
  await page
    .getByLabel("Have I checked my sentences for grammatical errors?")
    .check();
  await page
    .getByRole("navigation", { name: "Writing stages" })
    .getByRole("button", { name: "Brainstorming", exact: true })
    .click();
  await expect(page.getByLabel("Idea 1", { exact: true })).toHaveValue(
    "I read in the evening",
  );
  await page.getByLabel("Idea 1", { exact: true }).fill("Updated note");
  await page
    .getByRole("navigation", { name: "Writing stages" })
    .getByRole("button", { name: "Editing", exact: true })
    .click();
  await expect(page.getByLabel("Whole paragraph")).toHaveValue(paragraph);
  await expect(
    page.getByLabel("Have I checked my sentences for grammatical errors?"),
  ).toBeChecked();
  await expect(page.getByRole("status").first()).toContainText(
    "Progress saved",
  );
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Editing", exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Whole paragraph")).toHaveValue(paragraph);
  await page.close();
  page = await context.newPage();
  await page.goto("/");
  await expect(page.getByLabel("Whole paragraph")).toHaveValue(paragraph);
  await page.getByRole("button", { name: "Check My Paragraph" }).click();
  await expect(page.locator(".feedback")).toContainText(
    "On-device language check",
  );
  await expect(page.getByLabel("Whole paragraph")).toHaveValue(paragraph);
  await page.getByRole("button", { name: "Complete Editing" }).click();
  await expect(
    page.getByRole("heading", { name: "Look what you wrote." }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Save Paragraph", exact: true })
    .click();
  await page.getByRole("button", { name: "Continue to Next Task" }).click();
  await writeTask(page, 2);
  await page.getByRole("button", { name: "Continue to Next Task" }).click();
  await writeTask(page, 3);
  await page.getByRole("button", { name: "Continue to Next Task" }).click();
  const aiCalls: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/feedback")) aiCalls.push(r.url());
  });
  await writeTask(page, 4);
  await expect(
    page.getByRole("heading", {
      name: "Congratulations! You have completed the WriteStep learning pathway.",
    }),
  ).toBeVisible();
  expect(aiCalls).toHaveLength(0);
  await page.getByRole("button", { name: "Finish", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Look how far your words have come." }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Practise Again", exact: true })
    .click();
  await page.getByLabel("My topic").fill("A new independent topic");
  await page.getByRole("button", { name: "Start Brainstorming" }).click();
  await expect(
    page.getByRole("button", { name: "Explore guiding questions" }),
  ).toHaveCount(0);
  await page.getByLabel("Idea 1", { exact: true }).fill("My new idea");
  await page.getByRole("button", { name: "Go to Drafting" }).click();
  await page
    .getByLabel("Topic Sentence", { exact: true })
    .fill("My independent paragraph.");
  await page.getByRole("button", { name: "Go to Revising" }).click();
  await expect(
    page.getByRole("button", { name: "Check My Paragraph" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Go to Editing" }).click();
  await page.getByRole("button", { name: "Complete Editing" }).click();
  expect(aiCalls).toHaveLength(0);
  await page
    .getByRole("button", { name: "Save Paragraph", exact: true })
    .click();
  await page.getByRole("button", { name: /^My Paragraphs/ }).click();
  await expect(page.locator(".library-entry")).toHaveCount(2);
  await page.getByText("Read paragraph", { exact: true }).first().click();
  await expect(
    page.getByText("My independent paragraph.", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Delete", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.locator(".library-entry")).toHaveCount(2);
  await page
    .getByRole("button", { name: "Delete", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Delete paragraph", exact: true })
    .click();
  await expect(page.locator(".library-entry")).toHaveCount(1);
  await page.reload();
  await expect(page.locator(".library-entry")).toHaveCount(1);
});
test("server rejects task skipping, independent feedback, malicious origins and malformed data", async ({
  request,
}) => {
  const body = {
    task: 4,
    stage: "editing",
    topic: "Reading",
    paragraph: "I likes books.",
  };
  expect((await request.post("/api/feedback", { data: body })).status()).toBe(
    403,
  );
  expect(
    (
      await request.post("/api/feedback", {
        data: { ...body, task: 1, practice: true },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post("/api/feedback", { data: { ...body, task: 1 } })
    ).status(),
  ).toBe(401);
  expect(
    (await request.post("/api/progress", { data: { tasks: [] } })).status(),
  ).toBe(400);
  expect(
    (
      await request.post("/api/progress", {
        data: { tasks: [] },
        headers: { origin: "https://untrusted.example" },
      })
    ).status(),
  ).toBe(403);
});
test("offline shell reloads and preserves writing, manifest and icons are installable assets", async ({
  page,
  context,
}) => {
  await begin(page);
  await page.getByLabel("Idea 1", { exact: true }).fill("Offline idea");
  await expect(page.getByRole("status").first()).toContainText(
    "Progress saved",
  );
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const assets = await page.evaluate(async () => {
    const manifest = await (await fetch("/manifest.webmanifest")).json();
    return { manifest, icon: (await fetch("/icon-512.png")).status };
  });
  expect(assets.manifest.display).toBe("standalone");
  expect(assets.icon).toBe(200);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByLabel("Idea 1", { exact: true })).toHaveValue(
    "Offline idea",
  );
  await page.getByRole("button", { name: "Go to Drafting" }).click();
  await page
    .getByLabel("Topic Sentence", { exact: true })
    .fill("I can write offline.");
  await page.getByRole("button", { name: "Go to Revising" }).click();
  await page.getByRole("button", { name: "Check My Paragraph" }).click();
  await expect(page.locator(".feedback")).toContainText(
    "On-device language check",
  );
  await expect(page.getByRole("status").first()).toContainText("Offline");
  await page.reload();
  await expect(page.getByLabel("Whole paragraph")).toHaveValue(
    "I can write offline.",
  );
  await context.setOffline(false);
});
test("mobile and desktop layout, navigation, labelled demos, and screenshots", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Every great paragraph/ }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/home-desktop.png",
    fullPage: true,
  });
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".sidebar")).toHaveCSS("visibility", "hidden");
  await expect(page.locator(".sidebar")).toHaveCSS(
    "transform",
    "matrix(1, 0, 0, 1, -252, 0)",
  );
  await page.screenshot({
    path: "test-results/home-mobile.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByText("Explore demonstrations", { exact: true }).click();
  await page.getByRole("button", { name: "Teacher Dashboard · Demo" }).click();
  await expect(
    page.getByText("Demonstration only · Sample data"),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("review sheets fit phones and desktop and keep checklist progress", async ({
  page,
}) => {
  await begin(page);
  await page.getByLabel("Idea 1", { exact: true }).fill("A library");
  await page.getByRole("button", { name: "Go to Drafting" }).click();
  await page
    .getByLabel("Topic Sentence", { exact: true })
    .fill("I like books.");
  await page.getByRole("button", { name: "Go to Revising" }).click();
  await page.locator(".check-item input").first().check();
  await expect(page.locator(".checklist progress")).toHaveAttribute(
    "value",
    "1",
  );
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator(".sidebar")).toHaveCSS(
      "visibility",
      width < 701 ? "hidden" : "visible",
    );
    await page.screenshot({
      path: "test-results/review-" + width + ".png",
      fullPage: true,
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});

test("backup opens in an empty profile, keeps the draft and blocks a second import", async ({
  page,
}) => {
  await begin(page);
  await page.getByLabel("Idea 1", { exact: true }).fill("Read a book");
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: /^My Paragraphs/ })
    .first()
    .click();
  await page.getByText("Export progress backup").click();
  const file = await (await download).path();
  const fresh = await page.context().browser()!.newPage();
  await fresh.goto("http://127.0.0.1:3000/");
  await fresh
    .getByRole("button", { name: /^My Paragraphs/ })
    .first()
    .click();
  fresh.once("dialog", (dialog) => dialog.accept());
  await fresh.locator("input[type=file]").setInputFiles(file!);
  await fresh
    .getByRole("button", { name: "Continue Learning", exact: true })
    .click();
  await expect(fresh.getByLabel("Idea 1", { exact: true })).toHaveValue(
    "Read a book",
  );
  await fresh
    .getByRole("button", { name: /^My Paragraphs/ })
    .first()
    .click();
  await expect(fresh.locator("input[type=file]")).toHaveCount(0);
  await fresh.close();
});
test("device model analyses a topic and grammar without posting work", async ({
  page,
}) => {
  const posts: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET" || r.url().includes("/api/")) posts.push(r.url());
  });
  await begin(page);
  await page.getByRole("button", { name: "Explore guiding questions" }).click();
  await expect(page.locator(".guiding-list")).toContainText(
    "reader to remember",
  );
  await page.getByLabel("Idea 1", { exact: true }).fill("Books");
  await page.getByRole("button", { name: "Go to Drafting" }).click();
  await page
    .getByLabel("Topic Sentence", { exact: true })
    .fill("I love reading books.");
  await page
    .getByLabel("Supporting sentence 1", { exact: true })
    .fill("Cars have powerful engines.");
  await page
    .getByLabel("Concluding Sentence", { exact: true })
    .fill("She enjoy reading books.");
  await page.getByRole("button", { name: "Go to Revising" }).click();
  const check = page.getByRole("button", { name: "Check My Paragraph" });
  await check.click();
  await expect(page.locator(".feedback mark")).toContainText(
    "Cars have powerful engines",
  );
  await page.getByRole("button", { name: "Go to Editing" }).click();
  await check.click();
  await expect(page.locator(".feedback mark")).toContainText("enjoy");
  expect(posts).toEqual([]);
});

test("a blocked model leaves a private basic review available", async ({
  browser,
}) => {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  const posts: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST") posts.push(r.url());
  });
  await page.route("**/writing-model-v1.js", (r) => r.abort());
  await begin(page);
  await page.getByLabel("Idea 1", { exact: true }).fill("School library");
  await page.getByRole("button", { name: "Go to Drafting" }).click();
  await page
    .getByLabel("Topic Sentence", { exact: true })
    .fill("I read every day.");
  await page.getByRole("button", { name: "Go to Revising" }).click();
  await page.getByRole("button", { name: "Check My Paragraph" }).click();
  await expect(page.locator(".feedback")).toContainText("Basic check · No AI");
  expect(posts).toEqual([]);
  await context.close();
});
