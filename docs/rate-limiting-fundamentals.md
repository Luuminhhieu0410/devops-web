---
sidebar_position: 7
sidebar_label: "Rate limiting fundamentals"
---

# Rate limiting fundamentals

by @Nguyễn Ngọc Trường 

## Tổng quan

Rate limiting = kiểm soát số request/thao tác trong một khoảng thời gian để bảo vệ tài nguyên, giữ SLA và công bằng cho người dùng.

- Bảo vệ hạ tầng: chặn flood, giảm chi phí scale, ngăn DDoS tầng ứng dụng.
- Quản trị sản phẩm: định nghĩa quota theo gói, phân biệt free vs paid, bật tính năng burst có kiểm soát.
- An toàn & compliance: hạn chế brute-force đăng nhập, OTP, bảo vệ API nội bộ nhạy cảm.

Phân biệt: rate limit (giới hạn theo thời gian ngắn) khác throttling (cố tình làm chậm) và quota (hạn ngạch theo chu kỳ dài, ví dụ/ngày).

## Thuật ngữ cốt lõi

- Identity: đối tượng áp limit (IP, user id, API key, tenant, route).
- Window: khoảng thời gian kiểm tra (ms, giây, phút).
- Limit: số lần tối đa trong một window.
- Burst: lượng request có thể vượt trong thời gian ngắn trước khi limiter xiết lại.
- Penalty: hành vi khi vi phạm (429, delay, enqueue, drop).
- Scope: local (instance), regional (pod/zone), global (multi-region).

## Thuật toán phổ biến

### Fixed window counter

Đếm số request trong cửa sổ cố định (ví dụ: 60 giây). Dễ triển khai với Redis INCR/EXPIRE hoặc SQL.

- *Ưu*: đơn giản, tốc độ cao, phù hợp dashboard, rate limit nội bộ.
- *Nhược*: cho phép burst gấp đôi ở ranh giới cửa sổ.

### Sliding window log

Lưu timestamp từng request, loại bỏ bản ghi quá hạn khi kiểm tra.

- *Ưu*: chính xác, không burst.
- *Nhược*: tốn RAM/IO, cần pruning liên tục (Redis ZSET, Kafka).

### Sliding window counter

Giữ hai cửa sổ gần nhất, nội suy theo thời gian (Redis + Lua hoặc Envoy/Gateway).

- *Ưu*: mềm mại hơn fixed window nhưng vẫn nhẹ.
- *Nhược*: phải đồng bộ state giữa nhiều instance.

### Token bucket

Bucket được nạp token với tốc độ cố định; mỗi request lấy 1 token.

- *Ưu*: điều chỉnh dễ (capacity = burst, refill = throughput).
- *Nhược*: cần lưu state đồng bộ; phải xử lý clock drift khi nhiều node.

### Leaky bucket

Hàng đợi với tốc độ xả cố định; request dư bị trì hoãn hoặc drop.

- *Ưu*: giữ lưu lượng ổn định, bảo vệ downstream tốn tài nguyên.
- *Nhược*: cần background worker để "drip" hoặc mô phỏng bằng timestamp (GCRA).

### GCRA (Generic Cell Rate Algorithm)

Phiên bản leaky bucket không cần worker; tính toán thời điểm được phép request tiếp theo. Stripe, Cloudflare, Envoy sử dụng.

### Concurrency limiter

Giới hạn số request đang xử lý đồng thời (Max-In-Flight). Hữu ích với tác vụ I/O dài, batch job.

### Adaptive limiter

Điều chỉnh limit theo tín hiệu runtime (CPU, latency, queue depth). Ví dụ Envoy adaptive concurrency, Netflix Concurrency Limits.

## Kiến trúc triển khai

### Local vs global

- Local limiter (ngay trong service) nhanh nhưng không công bằng nếu scale ngang.
- Global limiter cần khoá phân tán (Redis, DynamoDB, Spanner) hoặc coordination layer (Envoy Global Rate Limit Service).

### Chia sẻ state

- Redis cluster + Lua script (atomic), Memcached + CAS, DynamoDB PartiQL (conditional update).
- Phải thêm retry/exponential backoff khi gặp race condition hoặc write hot key.

### Đa tầng

- Tầng edge (Cloudflare/Akamai) → API gateway (API Gateway, Kong, Apigee, Envoy) → service internal → database.
- Mỗi tầng nên có mục tiêu riêng (VD: edge chống DDoS, gateway enforce gói cước, service bảo vệ resource nội bộ).

### Backpressure & queue

Khi request bị limit, có 3 lựa chọn: trả 429, đưa vào hàng đợi (SQS, Kafka), hoặc degrade (ví dụ trả cached).

## Triển khai mẫu với Redis

Lua script token bucket (atomic, tránh race condition khi nhiều instance cùng truy cập).

```lua
-- KEYS[1] = key, ARGV = {capacity, refill_per_ms, now_ms}
local capacity = tonumber(ARGV[1])
local refill = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
local state = redis.call('HMGET', KEYS[1], 'tokens', 'ts')
local tokens = tonumber(state[1]) or capacity
local last = tonumber(state[2]) or now
local delta = math.max(0, now - last)
tokens = math.min(capacity, tokens + delta * refill)
if tokens < 1 then
  return {0, tokens}
end
tokens = tokens - 1
redis.call('HMSET', KEYS[1], 'tokens', tokens, 'ts', now)
redis.call('PEXPIRE', KEYS[1], math.ceil(capacity / refill))
return {1, tokens}
```

Kết quả: trả về 1 nếu cho phép, 0 nếu từ chối. Client nên đọc thêm phần tử thứ hai để biết số token còn lại.

Sliding window counter: lưu 2 key `current` và `previous`, cập nhật mỗi lần qua boundary; dùng Lua để đảm bảo tính toán một lần.

## Giao tiếp với client

- Trả HTTP 429 với thông điệp rõ ràng, kèm thời gian chờ.
- Header chuẩn: X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset/Retry-After.
- Tài liệu public nên ghi ví dụ, quota theo gói, hành vi khi vi phạm (soft/hard limit).

## Observability & vận hành

- Metric chính: tổng request, request bị limit (429), latency khi gần chạm ngưỡng, số token còn lại trung bình.
- Log sampling request bị chặn để audit, kết hợp trace ID.
- Alert khi tỷ lệ 429 tăng bất thường hoặc khi store (Redis) có latency cao.

## Testing & chaos

- Dùng k6/JMeter/Gatling để kiểm thử burst và steady traffic.
- Chaos: kill Redis node, tăng latency mạng để kiểm tra fallback (ví dụ degrade sang cache).
- Kiểm chứng fairness: nhiều client cùng quota phải nhận kết quả tương đương.

## Checklist nhanh khi thiết kế

- Xác định identity rõ ràng (IP + user + route sensitive).
- Chọn thuật toán phù hợp SLA (burst vs fairness).
- Quyết định hành vi khi vi phạm (429, queue, degrade).
- Chuẩn hoá header và thông báo lỗi.
- Thiết lập metric + alert + dashboard ngay từ đầu.

## Tài liệu tham khảo

- [Rate Limiting, Cells, and GCRA — Brandur Leach](https://brandur.org/rate-limiting)
- [Cloudflare Rate Limiting docs](https://developers.cloudflare.com/rate-limits/)
- [AWS API Gateway throttling & quota](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html)
- [Stripe API rate limit design notes](https://stripe.com/docs/rate-limits)

# Rate limiting fundamentals

TL;DR: Rate limiting bảo vệ tài nguyên, chia quota công bằng, và là điểm tựa để chống lạm dụng. Kết hợp nhiều kỹ thuật (token bucket, sliding window, leaky bucket, GCRA) cho phép cân bằng giữa hiệu năng, độ mượt và chi phí.

## Khi nào cần rate limiting

- API public / webhook receiver: chống flood, spam, abuse.
- Microservice nội bộ: bảo vệ downstream service/DB, tránh cascading failure.
- Endpoints nhạy cảm (login, reset password, pay): giới hạn brute force và lỗi logic.
- Tính phí theo usage tier: enforce quota theo plan, dự phòng revenue leak.

## Các chỉ số quan trọng

- Limit: quota trên mỗi window (req/s, req/min, req/day).
- Burst allowance: số request vượt ngưỡng cho phép trong ngắn hạn (token bucket capacity).
- Throttle delay: thời gian chờ hoặc Retry-After gửi cho client để tự backoff.
- 429 rate: % request bị từ chối. Mục tiêu <1% với traffic bình thường.
- State footprint: bộ nhớ lưu counter/log per key, ảnh hưởng chi phí Redis.

## Thuật toán phổ biến

- Fixed window counter
    
    Đếm request theo cửa sổ cố định (ví dụ mỗi phút). Ưu: rất đơn giản, dùng Redis INCR + EXPIRE. Nhược: dễ xảy ra burst khi người dùng spam ở ranh giới hai cửa sổ (Brandur, 2024).
    
    - Khi dùng: dashboard nội bộ, endpoint ít critical hoặc kết hợp cùng limiter mềm phía sau.
- Sliding window log
    
    Lưu timestamp mọi request và loại bỏ phần tử quá hạn. Chính xác tuyệt đối nhưng tốn bộ nhớ/IO nếu traffic lớn.
    
    - Nên dùng cho endpoint thanh toán, thao tác nhạy cảm.
- Sliding window counter
    
    Kết hợp hai cửa sổ gần nhất rồi nội suy theo thời gian. Chi phí thấp gần fixed window nhưng mượt hơn (dạng phổ biến trong Redis, Cloudflare).
    
    - Dùng cho API public nhiều traffic, cần hạn chế burst mà vẫn tối ưu cost.
- Token bucket
    
    Nạp token đều đặn, mỗi request tiêu thụ 1 token. Hai thông số quan trọng: capacity (burst) và refill rate (throughput).
    
    - Phù hợp REST/gRPC public API, đăng nhập, webhook receiver.
- Leaky bucket
    
    Hàng đợi FIFO với tốc độ xả cố định. Giữ lưu lượng ổn định, tránh spike ảnh hưởng downstream.
    
    - Dùng cho pipeline xử lý nặng (video, email batch).
- GCRA (Generic Cell Rate Algorithm)
    
    Biến thể leaky bucket không cần tiến trình drip. Tính toán dựa trên theoretical arrival time (TAT) nên chính xác và ổn định hơn trong môi trường phân tán (Brandur, 2024).
    
    - Áp dụng khi chạy trên nhiều node, cần deterministic limit (ví dụ Stripe, Cloudflare).

## Triển khai thực tế

- Layer gateway: dùng API Gateway (AWS, Kong, Cloudflare) để rate limit ngay sát edge.
- Layer app/service: middleware trong code (Express, Go Fiber, NestJS). Nên dựa trên backend store (Redis/Memcached) để chia sẻ state giữa instance.
- Layer DB: hạn chế query/call tốn kém (ví dụ limiting search API) bằng semaphore + backoff.
- Client-side: hiển thị quota, tự throttle để giảm lỗi 429 (Stripe khuyến nghị).

## Thiết kế multi-tier

1. Tầng 1: Edge limit theo IP để chặn flood sớm.
2. Tầng 2: Limit theo API key / shop / user ID (phân biệt kế hoạch pricing).
3. Tầng 3: Endpoint-specific limit (vd: POST /checkouts, POST /send-email).
4. Fallback: circuit breaker + queue để bảo vệ downstream.

## Quan sát & vận hành

- Expose header: X-RateLimit-Limit, X-RateLimit-Remaining, Retry-After.
- Log lý do 429 (per limiter). Stripe gửi header Stripe-Rate-Limited-Reason để debug.
- Dashboards: monitor tần suất 429, p95 latency trước khi limiter kích hoạt, số token còn lại.
- Alerting: gửi cảnh báo khi 429 > ngưỡng hoặc Redis hit 90% memory.

## Kiểm thử

- Unit test cho thuật toán: seed clock giả lập, kiểm tra allowance và retry-after.
- Load test theo burst vs steady traffic để xác định capacity.
- Chaos test: mô phỏng Redis down, kiểm tra fallback (ví dụ degrade sang fixed window in-memory).

## Checklist áp dụng cho Avada

1. Phân loại traffic: shop tier (Free, Pro, Enterprise), action (crawl, sync, webhook).
2. Chọn limiter chính: token bucket trên Redis Cluster (burst = 2× quota, refill theo QPS cam kết).
3. Bổ sung sliding counter cho endpoint critical (POST /feature-requests, /seo/audit).
4. Expose header chuẩn + document trên developer portal.
5. Thiết lập dashboard (Grafana): tỷ lệ 429 per app, token remaining, Redis latency.
6. Run playbook incident: khi Redis quá tải, scale out + giảm burst tạm thời.

## Tài liệu tham khảo

- Brandur, "Rate Limiting, Cells, and GCRA" (2024) – phân tích chi tiết các thuật toán và case GitHub.
- Stripe Docs, "Rate limits" (2025) – ví dụ limiter đa tầng, header phản hồi và quota cụ thể.
- AWS API Gateway FAQs – throttling giúp backend chịu spike và cách cấu hình plan/quota.