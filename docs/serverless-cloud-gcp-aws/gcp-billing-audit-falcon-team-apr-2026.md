---
sidebar_position: 1
sidebar_label: "GCP Billing Audit — Falcon Team (Apr 2026)"
---

# GCP Billing Audit — Falcon Team (Apr 2026)

<aside>
🔍 Audit GCP billing account 01BDCA-07A8E0-293FF2 (Avada Falcon) — ngày 21/04/2026. Focus: Firestore read ops tăng đột biến tháng 4.

</aside>

## 📊 Tổng Chi Phí

| Tháng | Chi phí | Ghi chú |
| --- | --- | --- |
| Feb 2026 | $6,085 | Baseline |
| Mar 2026 | $7,214 | Cloud Run Functions spike $4K |
| Apr 2026 (21 ngày) | $3,669 | Pace ~$5,500/tháng |

## 🚨 Root Cause: Firestore Read Spike Apr 1–7

Firestore reads nhảy từ 20M/ngày (baseline) lên 252M/ngày trong 7 ngày đầu tháng 4 — tốn thêm ~$700 chỉ trong 1 tuần.

| Ngày | Reads/ngày | Cost |
| --- | --- | --- |
| Apr 1 | 82M | $49 |
| Apr 2–6 | ~252M/ngày | $151/ngày |
| Apr 8+ | ~15–26M | $10–16 |
| Apr 12+ (hiện tại) | ~10M | $5–7 |

## 🔎 Code Issues Tìm Được

### [P0] reviewUpdatesScheduleGen2 — Hourly job đọc toàn bộ shops

File: packages/functions/src/handlers/cron/handleReviewUpdates.js

- Chạy HOURLY (schedule: '0 * * * *') — 24 lần/ngày
- Mỗi lần gọi getShopTrialOrPaidPlan() → fetch full documents của toàn bộ shops (~5–10K docs)
- N+1: 2 reads per review (getReviewByShopName + getShopInfoByShopName) trong Promise.all loop

<aside>
✅ Fix: Đổi schedule từ hourly → mỗi 6 tiếng. Tiết kiệm ~$150/tháng.

</aside>

### [P0] getReviewByShopName — Missing .limit(1)

File: packages/functions/src/repositories/reviewCrispRepository.js:36–46

- Query .where(customer == shopName).get() không có .limit(1) — đọc tất cả matching docs dù chỉ dùng docs[0]

<aside>
✅ Fix: Thêm .limit(1) vào getReviewByShopName() và getBadReviewByCustomer()

</aside>

### [P1] subscribeRecursive — Bulk FAQs/Meta không có circuit breaker

File: packages/functions/src/handlers/cron/subscribeRecursive.js

- Khi feature Bulk FAQs/Meta toggle ON cho nhiều shops đồng thời → recursive pubsub loops
- Mỗi shop có 1000+ analysis docs × nhiều shops = hàng triệu reads

<aside>
✅ Fix: Add circuit breaker MAX_BATCHES = 500. Log + alert khi vượt ngưỡng.

</aside>

### [P1] shopRepository — Fetch full documents thay vì field projection

File: packages/functions/src/repositories/shopRepository.js

<aside>
✅ Fix: Dùng .select(shopName, plan, isInstalled) thay vì fetch full document

</aside>

## 💰 Tóm Tắt Tiết Kiệm

| Fix | Tiết kiệm/tháng | Ưu tiên |
| --- | --- | --- |
| Hourly → 6h schedule | ~$150 | P0 |
| .limit(1) cho lookup queries | ~$10 | P0 — dễ fix |
| Field projection (select) | ~$25 | P1 |
| Circuit breaker bulk ops | ~$800 (phòng spike) | P1 |
| TOTAL (recurring) | ~$185/tháng |  |

## 📁 Các File Cần Review

- packages/functions/src/handlers/cron/handleReviewUpdates.js
- packages/functions/src/repositories/shopRepository.js
- packages/functions/src/handlers/cron/subscribeRecursive.js
- packages/functions/src/repositories/reviewCrispRepository.js