---
sidebar_position: 1
sidebar_label: "Logging"
---

# Logging

# Logging trong DevOps toàn tập – Dịch từ tài liệu quốc tế, theo hướng production

Tài liệu này tổng hợp kiến thức logging từ các nguồn chuẩn quốc tế: OpenTelemetry, CNCF Observability, Elastic, Grafana Loki, Fluent Bit/Fluentd, Vector, Splunk, Datadog và best practices vận hành hệ thống thực tế.

Mục tiêu: xây dựng hệ thống log có cấu trúc, dễ truy vấn, tiết kiệm chi phí, đảm bảo bảo mật và hỗ trợ điều tra sự cố nhanh.

> Nguyên tắc vàng: Logs dùng để trả lời “điều gì đã xảy ra?”, Metrics để biết “hệ thống đang ổn không?”, Traces để biết “request lỗi ở đâu?”.
> 

## 1) Logging trong DevOps là gì?

- Logging là quá trình ghi nhận sự kiện runtime của hệ thống/app để quan sát, debug, audit và điều tra sự cố.
- Trong DevOps, logging phải phục vụ cả vòng đời: phát triển -> CI/CD -> vận hành -> incident response -> postmortem.
- Mục tiêu không phải ghi “nhiều nhất”, mà ghi “đủ, đúng ngữ cảnh, truy vấn nhanh, chi phí hợp lý”.

## 2) Mô hình chuẩn của hệ thống logging

```
[App/Service/Infra] -> [Collector/Agent] -> [Pipeline xử lý] -> [Storage/Index] -> [Search/Dashboard/Alert]

Ví dụ stack:
App -> Fluent Bit -> Kafka -> Elasticsearch/OpenSearch -> Kibana
App -> Promtail/OTel Collector -> Loki -> Grafana
```

- Collector: Fluent Bit, Fluentd, Vector, Logstash, OTel Collector.
- Storage/index: Elasticsearch/OpenSearch, Loki, ClickHouse, Splunk, Datadog Logs.

## 3) Các loại log quan trọng cần phân loại

- Application logs: business event, exception, request lifecycle.
- System logs: kernel, OS, service manager (systemd/journalctl).
- Access logs: web/API gateway/load balancer.
- Audit logs: ai làm gì, khi nào, từ đâu (compliance).
- Security logs: auth failure, policy violation, suspicious behavior.

## 4) Log levels chuẩn và cách dùng

- TRACE: chi tiết rất sâu, chỉ bật khi debug cục bộ.
- DEBUG: thông tin kỹ thuật cho dev, tránh bật dài hạn ở production.
- INFO: sự kiện nghiệp vụ/chung cần theo dõi bình thường.
- WARN: bất thường chưa gây lỗi ngay.
- ERROR: lỗi làm hỏng một thao tác/request.
- FATAL: lỗi nghiêm trọng, service có thể dừng.

## 5) Structured logging (bắt buộc cho hệ thống hiện đại)

- Luôn log theo JSON thay vì text tự do để dễ parse/index/filter.
- Chuẩn hóa field name giữa các service.

```json
{
  "timestamp":"2026-03-03T12:30:21.123Z",
  "level":"ERROR",
  "service":"payment-api",
  "env":"prod",
  "trace_id":"a1b2c3...",
  "span_id":"d4e5f6...",
  "request_id":"req-123",
  "user_id":"u-456",
  "message":"charge failed",
  "error_code":"PAYMENT_GATEWAY_TIMEOUT",
  "duration_ms":512
}
```

## 6) Correlation ID, Trace ID, Context propagation

- Mỗi request cần request_id/trace_id để theo dấu xuyên suốt qua nhiều service.
- Chuẩn OpenTelemetry giúp gắn log-metrics-traces bằng trace_id/span_id.
- Nếu không có correlation id, debug hệ thống microservices sẽ rất tốn thời gian.

## 7) Thu thập log theo môi trường

### VM/Bare metal

- Dùng journald + Fluent Bit/Vector để ship log.

### Docker

- App nên ghi stdout/stderr; collector đọc docker logs driver hoặc file log container.

### Kubernetes

- Collector chạy DaemonSet (Fluent Bit/Vector/OTel Collector) thu từ /var/log/containers.

```bash
kubectl logs <pod> -n <ns>
kubectl logs <pod> -n <ns> --previous
```

## 8) Logging pipeline: parse, enrich, route

- Parse: chuyển log text -> JSON fields (regex/grok/parser).
- Enrich: thêm metadata (cluster, namespace, pod, node, version, team).
- Route: phân luồng theo severity/service/env sang storage phù hợp.
- Drop/sampling: loại bỏ noise để giảm chi phí.

## 9) Retention, tiering, lifecycle

- Không giữ cùng một retention cho mọi log.
- Gợi ý: hot 7-14 ngày (truy vấn nhanh), warm 30-90 ngày, archive dài hạn (S3/object storage).
- Đặt chính sách xóa tự động theo compliance/cost.

## 10) Logging và bảo mật dữ liệu (PII/secret)

1. Không log password, token, API key, cookie session.
2. Mask/Redact dữ liệu nhạy cảm (email, phone, card number).
3. Mã hóa in-transit và at-rest cho pipeline và storage.
4. Giới hạn quyền truy cập log bằng RBAC/least privilege.
5. Bật audit trail cho hành vi truy cập/xuất log.

```
# Ví dụ field cần redact
authorization: "Bearer ****"
password: "****"
credit_card: "****-****-****-1234"
```

## 11) Từ log đến alert: khi nào nên cảnh báo?

- Alert theo tần suất ERROR tăng đột biến.
- Alert theo pattern bảo mật (nhiều login fail, privilege escalation...).
- Alert theo business critical events (payment failed, order sync failed).
- Tránh alert spam: dùng threshold + window + dedup + silence policy.

## 12) Log quality: anti-pattern phổ biến

- Log quá nhiều (chatty logs) gây tốn tiền và khó tìm signal.
- Không có context (thiếu service/env/request_id).
- Message mơ hồ kiểu “Something went wrong”.
- Không chuẩn field giữa các service.
- Ghi stacktrace trùng lặp quá mức cho cùng lỗi lặp lại.

## 13) Chuẩn hóa schema log cho team

```
Core fields nên có:
- timestamp (UTC ISO8601)
- level
- message
- service
- env
- version
- host/pod/container
- request_id
- trace_id/span_id
- user_id (nếu có)
- error_code
- duration_ms
```

- Nên ban hành “Logging Contract” để mọi service tuân thủ nhất quán.

## 14) Logging trong CI/CD và release

- Mỗi pipeline cần log build/test/deploy rõ ràng, có artifact lưu khi fail.
- Gắn release version/git SHA vào log runtime để truy ngược nhanh.
- Sau deploy nên theo dõi error-rate logs 15-30 phút đầu (canary guardrail).

## 15) Công cụ phổ biến (so sánh nhanh)

- ELK/OpenSearch: mạnh truy vấn full-text, hệ sinh thái lớn, nhưng vận hành tốn công/cost nếu scale lớn.
- Loki: tối ưu chi phí nếu đi kèm labels hợp lý, phù hợp stack Grafana.
- Splunk/Datadog: managed mạnh mẽ, trả phí cao nhưng giảm công vận hành.
- Vector/Fluent Bit: collector nhẹ, hiệu năng tốt cho edge/node.

## 16) Logging cho microservices và event-driven

- Gắn trace context qua HTTP/gRPC/message broker headers.
- Log event publish/consume với event_id, topic, partition, offset.
- Khi retry/dead-letter, phải log rõ attempt count và reason.

## 17) Logging cho SRE/Oncall (runbook nhanh)

1. Xác định service và time window xảy ra sự cố.
2. Lọc theo env=prod + level>=ERROR + trace_id/request_id liên quan.
3. So sánh trước/sau thời điểm deploy.
4. Đối chiếu metrics (latency/error rate) và traces để khoanh vùng.
5. Kết luận root cause tạm thời + hành động giảm thiểu + postmortem.

## 18) Ví dụ truy vấn thực tế (mang tính khái niệm)

```
# Tìm lỗi payment trong 15 phút gần nhất
service:payment-api AND level:ERROR AND @timestamp:[now-15m TO now]

# Tìm request cụ thể theo trace_id
trace_id:"a1b2c3d4"

# Top error_code theo service
group by service,error_code count(*)
```

## 19) Chi phí logging và cách tối ưu

- Chi phí thường đến từ ingest volume + index + retention + query intensity.
- Giảm chi phí bằng: sampling log INFO/DEBUG, parse tại edge, retention theo tier, index chọn lọc.
- Đừng index mọi field; chỉ index field hay truy vấn.

## 20) Compliance & audit

- Xác định yêu cầu tuân thủ: PCI DSS, ISO 27001, SOC 2, GDPR...
- Thiết lập retention, immutability, access control và evidence trail tương ứng.
- Log truy cập hệ thống quan trọng phải có tính toàn vẹn và khả năng truy xuất nguồn gốc.

## 21) Mẫu checklist triển khai logging production

```
[ ] App dùng structured JSON logs
[ ] Có request_id/trace_id xuyên suốt
[ ] Đã redact PII/secrets
[ ] Collector có retry/buffer/backpressure
[ ] Có retention policy theo tier
[ ] Có dashboard + alert theo use-case quan trọng
[ ] Có runbook điều tra sự cố
[ ] Có kiểm soát quyền xem/xuất log
```

## 22) Lộ trình học logging DevOps (14 ngày)

1. Ngày 1-3: nền tảng logs/metrics/traces, log levels, JSON logging.
2. Ngày 4-6: collector và pipeline (Fluent Bit/Vector/OTel Collector).
3. Ngày 7-9: storage/query/dashboard/alert (Loki/ELK/Grafana).
4. Ngày 10-12: security, retention, cost optimization.
5. Ngày 13-14: thực hành incident drill + viết runbook + postmortem.

## 23) Nguồn tài liệu quốc tế nên đọc

- OpenTelemetry Logs specification (opentelemetry.io).
- CNCF Observability Whitepaper.
- Elastic/OpenSearch docs (ingest pipeline, ILM, query).
- Grafana Loki + Promtail/Alloy docs.
- Fluent Bit / Fluentd / Vector official docs.
- NIST/OWASP guidance về log security và monitoring.

## 24) Kết luận

Logging hiệu quả trong DevOps là sự kết hợp của kỹ thuật và kỷ luật: log có cấu trúc, ngữ cảnh đầy đủ, pipeline bền vững, bảo mật chặt chẽ, chi phí kiểm soát được và runbook rõ ràng cho oncall. Khi làm tốt logging, tốc độ xử lý sự cố và độ tin cậy hệ thống sẽ tăng rõ rệt.