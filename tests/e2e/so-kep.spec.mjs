import { expect, test } from "@playwright/test";

function attachErrorGuards(page) {
  const consoleErrors = [];
  const pageErrors = [];
  const failedResponses = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });
  page.on("response", (res) => {
    if (res.status() >= 400) {
      failedResponses.push(`${res.status()} ${res.url()}`);
    }
  });

  return {
    assertClean() {
      expect(consoleErrors, "Không được có lỗi console").toEqual([]);
      expect(pageErrors, "Không được có pageerror").toEqual([]);
      expect(failedResponses, "Không được có request lỗi >= 400").toEqual([]);
    },
  };
}

async function assertNoHorizontalOverflow(page) {
  const overflow = await page.evaluate(() => ({
    docOver: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    bodyOver: document.body.scrollWidth - document.body.clientWidth,
  }));
  expect(overflow.docOver, "Trang không được tràn ngang").toBeLessThanOrEqual(1);
  expect(overflow.bodyOver, "Body không được tràn ngang").toBeLessThanOrEqual(1);
}

test.describe("Sổ Kép E2E trên dist (/so-kep/)", () => {
  test("1. Sửa một số: khe hiện đúng số lệch, không có nút ghi; bấm sửa cho khớp thì ghi được đúng một dòng", async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto("./");

    // Dữ liệu mẫu nạp từ lõi thật: 5 bút toán (5..1), không bịa 4.812.
    const rows = page.getByTestId("journal-row");
    await expect(rows).toHaveCount(5);
    await expect(rows.first()).toHaveAttribute("data-entry-no", "5");
    await expect(page.locator("body")).not.toContainText("4.812");

    // Dải tổng không đặt role="status" trên cả dải; chỉ vùng sr-only thông báo khi chuyển trạng thái.
    await expect(page.getByTestId("totals-band")).not.toHaveAttribute("role", "status");

    // Sửa phí từ 5.500 thành 5.000 -> lệch 500.
    const feeInput = page.locator("#co2");
    await feeInput.fill("5000");

    await expect(page.getByTestId("totals-band")).toHaveClass(/totals-band--split/);
    await expect(page.getByTestId("gap-amount")).toHaveText("500");
    await expect(page.getByTestId("btn-post")).toHaveCount(0);
    await expect(page.getByTestId("blocked-message")).toContainText("thiếu 500 đồng");
    await expect(page.getByTestId("balance-status-live")).toHaveText("Hai vế đang lệch nhau.");
    await assertNoHorizontalOverflow(page);

    // Bấm sửa cho khớp -> hai vế chạm nhau, hiện nút ghi.
    await page.getByTestId("btn-fix").click();
    await expect(feeInput).toHaveValue("5.500");
    await expect(page.getByTestId("totals-band")).not.toHaveClass(/totals-band--split/);
    await expect(page.getByTestId("balance-status-live")).toHaveText("Hai vế đã khớp nhau.");

    // Ghi vào sổ -> thêm đúng 1 dòng (bút toán số 6).
    await page.getByTestId("btn-post").click();
    await expect(rows).toHaveCount(6);
    await expect(rows.first()).toHaveAttribute("data-entry-no", "6");
    await expect(rows.first()).toContainText("An chuyển cho Bình");

    // Bấm ghi lại cùng mã -> báo "đã ghi rồi, bút toán số 6", không thêm dòng.
    await page.getByTestId("btn-post").click();
    await expect(rows).toHaveCount(6);
    await expect(page.getByTestId("action-message")).toContainText("đã ghi rồi, bút toán số 6");

    // Bấm "Lập bút toán mới" -> sinh mã mới, ghi được bút toán số 7.
    await page.getByTestId("btn-new-entry").click();
    await page.getByTestId("btn-post").click();
    await expect(rows).toHaveCount(7);
    await expect(rows.first()).toHaveAttribute("data-entry-no", "7");

    await assertNoHorizontalOverflow(page);
    guard.assertClean();
  });

  test("2. Gửi cùng lệnh này 5 lần rồi bấm lại lần nữa: 5 dấu tròn từ lõi thật, vẫn đúng một dòng mới", async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto("./");

    const rows = page.getByTestId("journal-row");
    await expect(rows).toHaveCount(5);

    await page.getByTestId("btn-post-5").click();
    await expect(rows).toHaveCount(6);
    await expect(rows.first()).toHaveAttribute("data-entry-no", "6");

    const dots = page.getByTestId("five-dot");
    await expect(dots).toHaveCount(5);
    // Đợi cả 5 dấu hiện lần lượt xong.
    await expect(dots.nth(4)).toHaveAttribute("data-visible", "true");
    await expect(dots.nth(0)).toHaveAttribute("data-status", "POSTED");
    for (let i = 1; i < 5; i++) {
      await expect(dots.nth(i)).toHaveAttribute("data-status", "DUPLICATE");
    }

    // Bấm lại lần nữa liên tiếp với cùng mã: vẫn đúng 1 dòng mới, cả 5 kết quả từ lõi là DUPLICATE.
    await page.getByTestId("btn-post-5").click();
    await expect(rows).toHaveCount(6);
    await expect(dots.nth(4)).toHaveAttribute("data-visible", "true");
    for (let i = 0; i < 5; i++) {
      await expect(dots.nth(i)).toHaveAttribute("data-status", "DUPLICATE");
    }
    await expect(page.getByTestId("action-message")).toContainText("đã ghi rồi, bút toán số 6");

    await assertNoHorizontalOverflow(page);
    guard.assertClean();
  });

  test("3. Đảo một bút toán rồi đảo lại lần hai: giữ dòng cũ, thêm Đảo bút toán N, lần hai báo đã đảo rồi", async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto("./");

    const rows = page.getByTestId("journal-row");
    await expect(rows).toHaveCount(5);

    // Đảo bút toán số 5 (Nộp tiền tại quầy).
    await page.getByTestId("reverse-btn-5").click();
    await expect(rows).toHaveCount(6);
    await expect(rows.first()).toHaveAttribute("data-entry-no", "6");
    await expect(rows.first()).toContainText("Đảo bút toán 5");
    // Bút toán 5 cũ vẫn giữ nguyên trong nhật ký.
    await expect(page.locator('[data-entry-no="5"]')).toContainText("Nộp tiền tại quầy");

    // Đảo bút toán 5 lần thứ hai -> báo đã đảo rồi, không lộ mã ALREADY_REVERSED, không thêm dòng.
    await page.getByTestId("reverse-btn-5").click();
    await expect(rows).toHaveCount(6);
    const feedback = page.getByTestId("reverse-feedback");
    await expect(feedback).toContainText("đã đảo rồi");
    await expect(feedback).not.toContainText("ALREADY_REVERSED");

    await assertNoHorizontalOverflow(page);
    guard.assertClean();
  });

  test("4. Gõ thêm một chữ số vào giữa 2.005.500: con trỏ đứng đúng chỗ; dán và lỗi nhập liệu không hiện NaN", async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto("./");

    const debitInput = page.locator("#no1");
    await expect(debitInput).toHaveValue("2.005.500");

    // Đặt con trỏ sau "2.00" (index 4: "2.00|5.500") rồi gõ phím "9".
    await debitInput.click();
    await debitInput.evaluate((el) => el.setSelectionRange(4, 4));
    await page.keyboard.type("9");

    await expect(debitInput).toHaveValue("20.095.500");
    const caretAfterInsert = await debitInput.evaluate((el) => el.selectionStart);
    expect(caretAfterInsert, "Con trỏ phải đứng ngay sau chữ số 9 vừa gõ (20.09|5.500)").toBe(5);

    // Dán "2.000.000 đ" và "2000000" đều nhận đúng.
    const co1 = page.locator("#co1");
    await co1.fill("2.000.000 đ");
    await expect(co1).toHaveValue("2.000.000");
    await co1.fill("2000000");
    await expect(co1).toHaveValue("2.000.000");

    // Trống, số âm, số quá lớn có câu báo riêng và không bao giờ hiện NaN.
    await debitInput.fill("");
    await expect(page.locator("#no1-error")).toContainText("Chưa nhập");
    await expect(page.locator("body")).not.toContainText("NaN");

    await debitInput.fill("-5000");
    await expect(page.locator("#no1-error")).toContainText("không được âm");
    await expect(page.locator("body")).not.toContainText("NaN");

    await debitInput.fill("99999999999999999");
    await expect(page.locator("#no1-error")).toContainText("quá lớn");
    await expect(page.locator("body")).not.toContainText("NaN");

    await assertNoHorizontalOverflow(page);
    guard.assertClean();
  });

  test("5. Làm trọn một bút toán chỉ bằng bàn phím (Tab, nhập số, sửa khớp, Enter ghi vào sổ)", async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto("./");

    // Di chuyển bằng Tab từ đầu trang tới ô #co2 (Thu phí chuyển khoản).
    await page.locator("body").click({ position: { x: 4, y: 4 } });
    for (let step = 0; step < 12; step++) {
      await page.keyboard.press("Tab");
      const activeId = await page.evaluate(() => document.activeElement?.id ?? "");
      if (activeId === "co2") break;
    }
    await expect(page.locator("#co2")).toBeFocused();

    // Sửa phí bằng bàn phím thành 4000 -> lệch 1.500.
    await page.keyboard.press("Control+a");
    await page.keyboard.type("4000");
    await expect(page.getByTestId("gap-amount")).toHaveText("1.500");

    // Tab tới nút "Sửa phí cho khớp" và nhấn Enter.
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("btn-fix")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#co2")).toHaveValue("5.500");

    // Tab tới nút "Ghi vào sổ" và nhấn Enter.
    for (let step = 0; step < 12; step++) {
      const testId = await page.evaluate(() => document.activeElement?.getAttribute("data-testid") ?? "");
      if (testId === "btn-post") break;
      await page.keyboard.press("Tab");
    }
    await expect(page.getByTestId("btn-post")).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(page.getByTestId("journal-row")).toHaveCount(6);
    await expect(page.getByTestId("journal-row").first()).toHaveAttribute("data-entry-no", "6");

    await assertNoHorizontalOverflow(page);
    guard.assertClean();
  });

  test("6. Nhật ký ở mọi kích thước không vuốt ngang và luôn hiện đủ cả hai vế Nợ và Có", async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto("./");

    await assertNoHorizontalOverflow(page);

    const journalOverflow = await page.getByTestId("journal-list").evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    }));
    expect(journalOverflow.scrollWidth, "Nhật ký không được vuốt ngang").toBeLessThanOrEqual(
      journalOverflow.clientWidth + 1,
    );

    // Kiểm tra mọi dòng nhật ký đều nhìn thấy đủ vế Nợ, vế Có và nút Đảo trong khung hình ngang.
    const rows = page.getByTestId("journal-row");
    const count = await rows.count();
    const viewportWidth = page.viewportSize().width;
    for (let i = 0; i < count; i++) {
      const row = rows.nth(i);
      const debit = row.locator(".journal-cell--debit");
      const credit = row.locator(".journal-cell--credit");
      await expect(debit).toBeVisible();
      await expect(credit).toBeVisible();
      const debitBox = await debit.boundingBox();
      const creditBox = await credit.boundingBox();
      expect(debitBox.x + debitBox.width).toBeLessThanOrEqual(viewportWidth + 1);
      expect(creditBox.x + creditBox.width).toBeLessThanOrEqual(viewportWidth + 1);
    }

    guard.assertClean();
  });

  test("7. Chỉ khe giữa hai thanh tổng chuyển động; máy bật giảm chuyển động thì nhảy thẳng", async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);
    await page.goto("./");

    // Kiểm tra trên toàn bộ DOM: chỉ .totals-gap có transition-duration khác 0s.
    const transitioning = await page.evaluate(() => {
      const found = [];
      for (const el of document.querySelectorAll("*")) {
        const dur = getComputedStyle(el).transitionDuration;
        if (dur && dur !== "0s") {
          found.push(el.className);
        }
      }
      return found;
    });
    expect(transitioning).toEqual(["totals-gap"]);

    // Bật prefers-reduced-motion: reduce -> khe không còn transition và 5 dấu tròn hiện ngay lập tức.
    await page.emulateMedia({ reducedMotion: "reduce" });
    const gapDuration = await page
      .getByTestId("totals-gap")
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(gapDuration).toBe("0s");

    await page.getByTestId("btn-post-5").click();
    const dots = page.getByTestId("five-dot");
    for (let i = 0; i < 5; i++) {
      await expect(dots.nth(i)).toHaveAttribute("data-visible", "true");
    }

    guard.assertClean();
  });

  test("8. Máy tính bảng dọc không tràn ngang, kể cả khi số tiền lớn nhất", async ({ page }) => {
    for (const width of [768, 820, 834, 1024]) {
      await page.setViewportSize({ width, height: 1180 });
      await page.goto("./");
      await page.reload();
      await page.fill("#no1", "9007199254740991");
      await page.fill("#co1", "9007199254740990");
      await page.fill("#co2", "1");
      await page.getByTestId("btn-post").click();
      await expect(page.getByTestId("journal-row")).toHaveCount(6);
      await assertNoHorizontalOverflow(page);
    }
  });

  test("9. Dán số có phần lẻ giữ đúng số tiền; bấm nút bằng bàn phím không mất chỗ đứng", async ({ page }) => {
    await page.goto("./");
    await page.locator("#no1").selectText();
    await page.locator("#no1").evaluate((el) => {
      const data = new DataTransfer();
      data.setData("text/plain", "3.000.000,50");
      el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    });
    await expect(page.locator("#no1")).toHaveValue("3.000.000");
    await expect(page.getByTestId("no1-note")).toContainText("phần lẻ");

    await page.getByTestId("btn-fix").press("Enter");
    await expect(page.getByTestId("btn-post")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("journal-row")).toHaveCount(6);
    await page.getByTestId("btn-new-entry").press("Enter");
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  });
});
