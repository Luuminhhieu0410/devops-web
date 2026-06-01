---
sidebar_position: 5
sidebar_label: "Monitoring"
---

# Monitoring

# Monitoring trong DevOps toàn tập – Dịch từ tài liệu quốc tế, theo hướng production

Tài liệu này tổng hợp kiến thức monitoring từ các nguồn chuẩn quốc tế: Google SRE, CNCF Observability, Prometheus, Grafana, OpenTelemetry, Datadog/New Relic/Splunk Observability và thực hành vận hành production.

Mục tiêu: thiết kế hệ thống monitoring giúp phát hiện sớm sự cố, giảm MTTR, tăng độ tin cậy và hỗ trợ quyết định kỹ thuật dựa trên dữ liệu.

> Monitoring tốt không phải có nhiều dashboard, mà là phát hiện đúng vấn đề, đúng lúc, đúng người, với runbook rõ ràng.
> 

## 1) Monitoring là gì trong DevOps?

- Monitoring là quan sát liên tục trạng thái hệ thống để biết nó có “đúng như kỳ vọng” không.
- Trong DevOps, monitoring gắn chặt với vòng đời CI/CD, incident response, postmortem và cải tiến reliability.
- Mục tiêu cốt lõi: giảm downtime, giảm lỗi người dùng gặp phải, tối ưu hiệu năng và chi phí vận hành.

## 2) Ba trụ cột observability

- Metrics: số liệu định lượng theo thời gian (CPU, latency, error rate, throughput).
- Logs: sự kiện chi tiết mô tả điều gì đã xảy ra.
- Traces: luồng request xuyên qua nhiều service để tìm bottleneck/lỗi.
- Monitoring thường bắt đầu từ metrics + alerting; observability đầy đủ cần cả logs và traces.

## 3) Golden Signals và RED/USE

- Golden Signals (Google SRE): Latency, Traffic, Errors, Saturation.
- RED (cho service/API): Rate, Errors, Duration.
- USE (cho resource): Utilization, Saturation, Errors.
- Đây là khung ưu tiên để chọn metric quan trọng thay vì “đo tất cả mọi thứ”.

## 4) SLI, SLO, SLA (nền tảng reliability)

- SLI: chỉ số đo chất lượng dịch vụ (ví dụ tỷ lệ request thành công).
- SLO: mục tiêu cho SLI (ví dụ 99.9% request < 500ms/tháng).
- SLA: cam kết thương mại với khách hàng, có ràng buộc pháp lý/tài chính.
- SLO tốt giúp team cân bằng tốc độ release và độ ổn định qua error budget.

## 5) Kiến trúc monitoring chuẩn

```
[Targets: app/infra/k8s/db] -> [Collector/Exporter/Agent] -> [TSDB/Storage] -> [Dashboard] -> [Alert Engine] -> [On-call]

Ví dụ stack open-source:
Prometheus + Alertmanager + Grafana + OpenTelemetry Collector
```

- Exporter phổ biến: node_exporter, kube-state-metrics, cAdvisor, blackbox_exporter, postgres_exporter...

## 6) Metrics quan trọng theo lớp hệ thống

### Hạ tầng

- CPU, memory, disk IOPS/latency, filesystem usage, network throughput/errors.

### Ứng dụng

- RPS/QPS, p50/p95/p99 latency, error rate, queue depth, retries, timeout count.

### Cơ sở dữ liệu

- Connections, slow queries, lock wait, replication lag, cache hit ratio.

### Message broker/cache

- Consumer lag, queue size, publish/consume rate, eviction rate.

## 7) Monitoring cho Kubernetes

- Cluster level: node health, API server latency/error, etcd, scheduler/controller metrics.
- Workload level: pod restarts, pending pods, OOMKilled, HPA events, resource requests/limits usage.
- Service level: error rate/latency theo namespace/deployment.

```bash
kubectl top nodes
kubectl top pods -A
kubectl get events -A --sort-by=.metadata.creationTimestamp
```

## 8) Instrumentation và OpenTelemetry

- Instrumentation = thêm metric/trace vào code hoặc dùng auto-instrumentation.
- OpenTelemetry giúp thống nhất chuẩn telemetry giữa nhiều ngôn ngữ/framework.
- Luôn gắn service.name, environment, version, instance_id để truy vấn chuẩn.

## 9) Alerting: thiết kế cảnh báo hiệu quả

- Alert phải action-able: có người chịu trách nhiệm + hành động rõ ràng.
- Ưu tiên alert theo symptom người dùng bị ảnh hưởng (SLO burn), sau đó mới alert nội bộ thành phần.
- Dùng threshold + duration + dedup + inhibition để tránh alert storm.

```
Ví dụ nguyên tắc:
- Warning: error rate > 2% trong 10 phút
- Critical: error rate > 5% trong 5 phút
- Page on-call chỉ cho Critical ảnh hưởng user
```

## 10) Alert fatigue và cách giảm nhiễu

1. Xóa alert không hành động được.
2. Gộp alert trùng lặp theo service/cluster.
3. Tách severity rõ ràng (info/warn/critical).
4. Thêm maintenance window/silence khi deploy lớn.
5. Rà soát chất lượng alert định kỳ hàng tháng.

## 11) Dashboard design chuẩn

- Dashboard theo use-case: executive, on-call, service owner, infra owner.
- Mỗi dashboard nên trả lời câu hỏi cụ thể, không nhồi quá nhiều chart.
- Bố cục khuyến nghị: SLO/Golden Signals ở trên cùng, drill-down ở dưới.
- Chuẩn hóa template dashboard để team dễ maintain.

## 12) Monitoring trong CI/CD và release

- Sau deploy, theo dõi health gate 15-30 phút: error rate, latency, saturation.
- Canary/blue-green release cần metric guardrail tự động rollback nếu vượt ngưỡng.
- Đính release version/git SHA vào metric labels/log fields để truy vết nhanh.

## 13) Synthetic monitoring & RUM

- Synthetic: robot kiểm tra định kỳ endpoint/user journey từ nhiều khu vực.
- RUM (Real User Monitoring): đo trải nghiệm thật của người dùng (web/mobile).
- Nên kết hợp cả hai: synthetic để chủ động phát hiện, RUM để đo tác động thật.

## 14) Uptime monitoring và health checks

- Liveness: tiến trình còn sống?
- Readiness: service sẵn sàng nhận traffic?
- Deep healthcheck: kiểm tra dependency quan trọng (DB, cache, queue) có timeout giới hạn.
- Không nên trả “200 OK” giả khi dependency chính đã hỏng.

## 15) Capacity planning từ monitoring data

- Dùng trend CPU/memory/traffic theo mùa để dự báo tài nguyên.
- Xác định bottleneck trước khi mở rộng ngang/dọc.
- Theo dõi cost observability (ingest, retention, query) như một hạng mục FinOps.

## 16) Security monitoring (SecOps giao thoa DevOps)

- Theo dõi auth failures, privilege escalation, bất thường network traffic.
- Kết hợp SIEM/EDR với metrics+logs để tăng năng lực phát hiện.
- Áp dụng nguyên tắc least privilege cho hệ thống monitoring và dữ liệu telemetry.

## 17) Monitoring cho microservices

- Bắt buộc có service map, distributed tracing và correlation IDs.
- Theo dõi dependency latency (downstream calls) và retry storms.
- Đặt SLO theo từng critical path nghiệp vụ, không chỉ theo từng service độc lập.

## 18) Monitoring cho database và stateful systems

- Theo dõi replication lag, checkpoint/write amplification, lock contention.
- Thiết lập alert theo tốc độ tăng queue/connection thay vì chỉ absolute threshold.
- Có dashboard riêng cho backup/restore success rate và RPO/RTO.

## 19) Runbook cho on-call (khung điều tra sự cố)

1. Nhận alert -> xác nhận mức ảnh hưởng user/business.
2. Khoanh vùng: service nào, region nào, từ thời điểm nào.
3. Kiểm tra golden signals + logs + traces cùng time window.
4. So sánh với thay đổi gần nhất (deploy/config/infra).
5. Thực hiện mitigation (rollback, scale, feature flag, circuit breaker).
6. Cập nhật incident channel + viết postmortem có action items.

## 20) Postmortem và cải tiến liên tục

- Postmortem không đổ lỗi cá nhân; tập trung vào hệ thống và quy trình.
- Mỗi incident phải sinh action item đo được: alert mới, dashboard mới, test mới, playbook mới.
- Theo dõi MTTD, MTTA, MTTR theo quý để đánh giá hiệu quả monitoring.

## 21) Công cụ monitoring phổ biến (so sánh nhanh)

- Prometheus + Grafana: open-source mạnh, linh hoạt, cần tự vận hành.
- Datadog/New Relic: managed toàn diện, nhanh triển khai, chi phí cao hơn.
- Cloud-native suites (CloudWatch, Azure Monitor, GCP Cloud Monitoring): tích hợp tốt hạ tầng cloud tương ứng.
- Lựa chọn công cụ nên dựa trên scale, năng lực team, yêu cầu compliance và ngân sách.

## 22) Anti-patterns thường gặp

- Dashboard đẹp nhưng không ai dùng khi incident.
- Alert quá nhiều và không có owner.
- Thiếu metric business quan trọng (checkout success, payment success...).
- Không kiểm thử alert/rule sau khi thay đổi hạ tầng.
- Không có runbook khiến on-call mất thời gian đoán.

## 23) Checklist triển khai monitoring production

```
[ ] Đã định nghĩa SLI/SLO cho dịch vụ quan trọng
[ ] Có dashboard Golden Signals cho từng critical service
[ ] Alert có severity + owner + runbook link
[ ] Có synthetic checks cho endpoint quan trọng
[ ] Có trace + log correlation cho flow chính
[ ] Có quy trình incident + postmortem rõ ràng
[ ] Có policy retention dữ liệu monitoring phù hợp
[ ] Có review định kỳ chất lượng alert/dashboard
```

## 24) Lộ trình học monitoring DevOps (14 ngày)

1. Ngày 1-3: nền tảng metrics/logs/traces, Golden Signals, RED/USE.
2. Ngày 4-6: Prometheus scraping/exporters, Grafana dashboard cơ bản.
3. Ngày 7-9: Alertmanager rules, routing, on-call workflow.
4. Ngày 10-12: OpenTelemetry tracing + correlation với logs.
5. Ngày 13-14: incident drill, viết runbook, tối ưu alert noise.

## 25) Nguồn tài liệu quốc tế nên đọc

- Google SRE Book & Workbook (sre.google).
- Prometheus docs + best practices (prometheus.io).
- Grafana docs (grafana.com/docs).
- OpenTelemetry docs (opentelemetry.io).
- CNCF Observability resources.
- Cloud provider observability docs (AWS/Azure/GCP).

## 26) Kết luận

Monitoring hiệu quả là nền móng của vận hành hiện đại: phát hiện nhanh, phản ứng đúng, học từ sự cố và cải tiến liên tục. Khi monitoring gắn với SLO, runbook và quy trình on-call chặt chẽ, độ tin cậy hệ thống sẽ tăng rõ rệt và tốc độ phát triển sản phẩm cũng an toàn hơn.