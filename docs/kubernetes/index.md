---
sidebar_position: 3
sidebar_label: "Kubernetes"
---

# Kubernetes

# Kubernetes (K8s) toàn tập – Dịch từ tài liệu quốc tế, theo hướng thực chiến production

Tài liệu tổng hợp từ Kubernetes official docs (kubernetes.io), CNCF resources, container runtime docs (containerd), CNI/CSI docs, Prometheus/Grafana ecosystem và các thực hành vận hành cụm production.

Mục tiêu: giúp team hiểu rõ bản chất K8s, deploy đúng chuẩn, vận hành an toàn, xử lý sự cố nhanh và mở rộng bền vững.

> Kubernetes không chỉ là deploy app. Đó là nền tảng orchestration gồm scheduling, networking, security, observability và lifecycle automation.
> 

## 1) Kubernetes là gì? Khi nào nên dùng?

- Kubernetes là hệ thống orchestration container tự động: deploy, scale, self-heal, service discovery, rolling update.
- Nên dùng khi có nhiều service/microservices, cần HA, cần chuẩn hóa môi trường và tự động vận hành.
- Không nhất thiết dùng cho app nhỏ 1-2 service nếu team chưa có năng lực vận hành.

## 2) Kiến trúc K8s tổng quan

- Control Plane: API Server, etcd, Scheduler, Controller Manager.
- Worker Node: kubelet, kube-proxy, container runtime (thường là containerd).
- Declarative model: bạn khai báo trạng thái mong muốn (YAML), Kubernetes đưa hệ thống về trạng thái đó.

```
User -> kubectl -> API Server -> etcd
                          -> Scheduler -> Node
                          -> Controllers -> reconcile loop
```

## 3) Các object cốt lõi phải nắm chắc

- Pod: đơn vị chạy nhỏ nhất (1 hoặc nhiều containers liên quan).
- Deployment: quản lý ReplicaSet, rolling update/rollback cho stateless app.
- StatefulSet: cho workload có trạng thái (DB, queue) cần identity ổn định.
- DaemonSet: chạy 1 pod trên mỗi node (log agent, monitoring agent).
- Service: expose Pod theo DNS ổn định (ClusterIP/NodePort/LoadBalancer).
- Ingress/Gateway: định tuyến HTTP(S) từ ngoài vào service nội bộ.
- ConfigMap/Secret: tách config và thông tin nhạy cảm khỏi image.
- Job/CronJob: chạy batch một lần hoặc theo lịch.

## 4) Namespace, label, selector

- Namespace giúp tách môi trường/team trong cùng cluster.
- Label/selector là nền tảng để service, deployment, network policy “bắt” đúng pod.

```yaml
metadata:
  labels:
    app: payment
    env: prod
```

## 5) Quy trình deploy chuẩn

1. Build image immutable theo commit SHA.
2. Push registry (GHCR/ECR/GCR/ACR).
3. Apply manifest/Helm chart.
4. Kiểm tra rollout, health, metrics, logs.
5. Rollback ngay nếu lỗi vượt ngưỡng.

```bash
kubectl apply -f k8s/
kubectl rollout status deploy/api -n prod
kubectl get pods -n prod
kubectl logs -f deploy/api -n prod
```

## 6) YAML mẫu: Deployment + Service

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
  namespace: prod
spec:
  replicas: 3
  selector:
    matchLabels:
      app: api
  template:
    metadata:
      labels:
        app: api
    spec:
      containers:
        - name: api
          image: registry.example.com/api:sha-abc123
          ports:
            - containerPort: 3000
          readinessProbe:
            httpGet: { path: /ready, port: 3000 }
            initialDelaySeconds: 5
          livenessProbe:
            httpGet: { path: /health, port: 3000 }
            initialDelaySeconds: 15
          resources:
            requests: { cpu: "100m", memory: "128Mi" }
            limits:   { cpu: "500m", memory: "512Mi" }
---
apiVersion: v1
kind: Service
metadata:
  name: api
  namespace: prod
spec:
  selector:
    app: api
  ports:
    - port: 80
      targetPort: 3000
  type: ClusterIP
```

## 7) Health checks: readiness vs liveness vs startup

- readinessProbe: pod đã sẵn sàng nhận traffic chưa?
- livenessProbe: process còn “sống” đúng không? fail thì restart container.
- startupProbe: cho app khởi động chậm, tránh bị kill quá sớm.

## 8) Resource requests/limits và autoscaling

- requests: scheduler dùng để xếp pod lên node.
- limits: ngưỡng tối đa container được dùng.
- HPA tự động scale theo CPU/memory/custom metrics.

```bash
kubectl autoscale deploy api --cpu-percent=70 --min=3 --max=10 -n prod
```

- VPA điều chỉnh requests/limits theo lịch sử sử dụng (cần cân nhắc với HPA).

## 9) Networking trong K8s

- Mỗi Pod có IP riêng (flat network model).
- Service cung cấp DNS ổn định: <service>.<namespace>.svc.cluster.local
- Ingress Controller (Nginx, Traefik, HAProxy) xử lý route HTTP/TLS.
- NetworkPolicy dùng để giới hạn traffic east-west, giảm rủi ro lateral movement.

## 10) Storage trong K8s (CSI, PV, PVC)

- PV (PersistentVolume): tài nguyên lưu trữ từ cluster/storage backend.
- PVC (PersistentVolumeClaim): yêu cầu dung lượng từ workload.
- StorageClass: policy provisioning (gp3, standard-rwo, v.v.).

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: pg-data
  namespace: prod
spec:
  accessModes: ["ReadWriteOnce"]
  resources:
    requests:
      storage: 20Gi
  storageClassName: gp3
```

## 11) Config & Secret management

- ConfigMap cho config không nhạy cảm.
- Secret cho dữ liệu nhạy cảm (base64, nhưng cần encryption at rest + RBAC).
- Production nên dùng External Secrets Operator/Vault/Cloud Secret Manager.

## 12) Security nền tảng (bắt buộc production)

1. RBAC tối thiểu quyền cần thiết (least privilege).
2. Pod Security Standards (restricted) hoặc policy engine (OPA Gatekeeper/Kyverno).
3. NetworkPolicy mặc định deny + allow theo nhu cầu.
4. Image scanning + ký image + kiểm soát provenance (supply chain).
5. Không chạy container privileged trừ khi thật sự cần.
6. Rotate secrets, audit logs, cập nhật cluster định kỳ.

## 13) CI/CD cho Kubernetes

- Pipeline gợi ý: lint -> unit test -> build image -> scan -> deploy staging -> e2e -> manual approve -> prod.
- GitOps (Argo CD/Flux) giúp kiểm soát thay đổi qua Git và dễ audit.
- Dùng Helm/Kustomize để quản lý cấu hình theo môi trường.

## 14) Helm và Kustomize

- Helm: package manager cho K8s, dùng values để tùy biến.
- Kustomize: overlay cấu hình YAML theo môi trường, không cần template engine riêng.

```bash
# Helm
helm upgrade --install api ./chart -n prod -f values-prod.yaml

# Kustomize
kubectl apply -k overlays/prod
```

## 15) Quan sát hệ thống (Observability)

- Metrics: Prometheus + Grafana.
- Logs: Loki/ELK/OpenSearch + collector (Fluent Bit/Vector).
- Tracing: OpenTelemetry + Jaeger/Tempo.
- Alert: Alertmanager + runbook rõ ràng.

## 16) SLO/SLI và vận hành production

- Đặt SLI (latency, error rate, availability) + SLO rõ cho từng service.
- Tạo error budget để cân bằng tốc độ release và độ ổn định.
- Dùng canary/blue-green cho release rủi ro cao.

## 17) Troubleshooting Kubernetes thực chiến

```bash
kubectl get pods -A
kubectl describe pod <pod> -n <ns>
kubectl logs <pod> -n <ns> --previous
kubectl get events -n <ns> --sort-by=.metadata.creationTimestamp
kubectl top pods -n <ns>
kubectl top nodes
```

1. Pod Pending -> thiếu resource, sai node selector/taint, PVC chưa bind.
2. CrashLoopBackOff -> app lỗi startup, config sai, thiếu secret/env.
3. ImagePullBackOff -> sai image/tag hoặc thiếu registry credentials.
4. 503 qua Ingress -> service selector sai, pod chưa readiness, endpoint rỗng.

## 18) Backup & DR cho cluster

- Sao lưu etcd (với self-managed control plane).
- Sao lưu stateful data theo storage-level snapshot.
- Backup manifests/GitOps repo + secrets strategy rõ ràng.
- Thực hành DR drill định kỳ (restore thật, đo RTO/RPO).

## 19) Multi-cluster & môi trường

- Tách cluster theo mục tiêu: dev/stg/prod hoặc theo domain/team khi quy mô lớn.
- Dùng policy và template thống nhất để giảm drift giữa cluster.
- Theo dõi cost theo namespace/team (FinOps).

## 20) Best practices production checklist

```
[ ] Tất cả workload có requests/limits
[ ] Readiness/Liveness/Startup probe đầy đủ
[ ] RBAC + NetworkPolicy đã bật và kiểm thử
[ ] Secrets không hardcode trong Git
[ ] Pipeline có scan image + policy gates
[ ] Có dashboard + alert + runbook sự cố
[ ] Có kế hoạch rollback/canary rõ ràng
[ ] Backup và DR drill định kỳ
```

## 21) Lộ trình học Kubernetes 30 ngày

1. Tuần 1: Pod/Deployment/Service/ConfigMap/Secret + kubectl cơ bản.
2. Tuần 2: Ingress, storage, probes, resources, autoscaling.
3. Tuần 3: Helm/Kustomize, CI/CD, GitOps, security policy.
4. Tuần 4: observability, troubleshooting, HA, DR và tối ưu vận hành.

## 22) Nguồn tài liệu quốc tế nên ưu tiên đọc

- Kubernetes Official Docs: kubernetes.io/docs
- CNCF Landscape + Cloud Native patterns.
- Helm docs, Kustomize docs.
- Prometheus/Grafana/Loki/OpenTelemetry docs.
- Kubernetes Security Best Practices (NSA/CISA + community guidance).

## 23) Kết luận

Kubernetes mạnh nhất khi team có nền tảng tốt về container, Linux, networking và automation. Để vận hành bền vững, hãy ưu tiên chuẩn hóa manifest, tự động hóa qua CI/CD/GitOps, bảo mật theo least privilege và observability toàn diện ngay từ đầu.

[Logging](./logging.md)