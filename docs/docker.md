---
sidebar_position: 2
sidebar_label: "Docker"
---

# Docker

# Docker toàn tập – Bản thực hành cho Dev/DevOps/SRE

Tài liệu này tổng hợp kiến thức Docker theo hướng thực chiến, tham chiếu từ Docker Docs (docs.docker.com), OCI specs, containerd/runc docs, BuildKit, Compose spec và best practices vận hành production.

Mục tiêu: nắm chắc từ khái niệm image/container đến build tối ưu, networking, volumes, bảo mật, CI/CD và troubleshooting.

> Lưu ý: Docker mạnh nhất khi đi kèm kỷ luật quy trình (Dockerfile chuẩn, image nhỏ, scan bảo mật, quan sát log/metrics, rollback rõ ràng).
> 

## 1) Docker là gì? Vì sao dùng?

- Docker là nền tảng đóng gói ứng dụng + dependency thành image để chạy nhất quán giữa môi trường dev/stg/prod.
- Container dùng kernel của host (nhẹ hơn VM), cách ly bằng namespaces và cgroups.
- Lợi ích: triển khai nhanh, dễ tái lập, giảm “chạy máy em thì được”.
- Không nên nhầm Docker = Kubernetes. Docker giải quyết đóng gói/chạy container; Kubernetes giải quyết orchestration quy mô lớn.

## 2) Kiến trúc Docker cốt lõi

- Docker Client (docker CLI) gửi lệnh.
- Docker Engine (dockerd) quản lý images, containers, network, volume.
- containerd + runc thực thi container runtime theo chuẩn OCI.
- Registry (Docker Hub/GHCR/ECR/GCR/ACR) lưu trữ image.

## 3) Khái niệm bắt buộc phải nắm

- Image: template read-only tạo container.
- Container: tiến trình đang chạy từ image.
- Layer: mỗi bước trong Dockerfile tạo layer, giúp cache build.
- Volume: lưu dữ liệu bền vững ngoài vòng đời container.
- Network: cầu nối giao tiếp giữa container và bên ngoài.

## 4) Lệnh Docker nền tảng

```bash
docker version
docker info
docker images
docker ps -a
docker pull nginx:alpine
docker run --name web -p 8080:80 -d nginx:alpine
docker logs -f web
docker exec -it web sh
docker stop web && docker rm web
docker rmi nginx:alpine
```

## 5) Dockerfile chuẩn (best practices)

```docker
# syntax=docker/dockerfile:1
FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

FROM node:20-alpine AS build
WORKDIR /app
COPY . .
RUN npm ci && npm run build

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/index.js"]
```

- Dùng multi-stage build để image nhỏ, sạch, bảo mật hơn.
- Pin image tag rõ ràng (tránh latest trong production).
- Không chạy ứng dụng bằng root nếu không cần.

## 6) .dockerignore (rất quan trọng)

```
node_modules
.git
.env
coverage
*.log
Dockerfile*
README.md
```

- Giảm context build => nhanh hơn, ít rò rỉ file nhạy cảm.

## 7) Build image tối ưu bằng BuildKit

```bash
DOCKER_BUILDKIT=1 docker build -t myapp:1.0.0 .
docker buildx create --use
docker buildx build --platform linux/amd64,linux/arm64 -t ghcr.io/org/myapp:1.0.0 --push .
```

- Dùng buildx cho multi-arch image (M-series Mac + server x86).

## 8) Docker Compose cho local/dev

```yaml
services:
  app:
    build: .
    ports:
      - "3000:3000"
    env_file:
      - .env
    depends_on:
      db:
        condition: service_healthy
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_PASSWORD: example
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      timeout: 3s
      retries: 10
volumes:
  pgdata: {}
```

- Compose phù hợp môi trường dev/test, demo stack nhiều service.

## 9) Network trong Docker

```bash
docker network ls
docker network create app-net
docker run -d --name api --network app-net myapi:latest
docker run -d --name redis --network app-net redis:7-alpine
```

- Bridge network: mặc định cho host đơn.
- Host network: hiệu năng cao hơn nhưng giảm cách ly.
- Overlay network: dùng trong swarm/multi-host.

## 10) Volumes và dữ liệu bền vững

```bash
docker volume create pgdata
docker run -d --name db -v pgdata:/var/lib/postgresql/data postgres:16-alpine
docker volume inspect pgdata
```

- Data database luôn nên nằm trên volume, không để trong writable layer của container.

## 11) Biến môi trường, config và secrets

- Không bake secrets vào image.
- Dùng env file cho local, secret manager cho production (Vault, AWS/GCP/Azure secrets).

```bash
docker run --env-file .env -p 3000:3000 myapp:1.0.0
```

## 12) Security baseline cho Docker

1. Dùng image base tối thiểu (alpine/distroless khi phù hợp).
2. Chạy non-root user.
3. Read-only filesystem nếu có thể.
4. Giới hạn CPU/RAM/pids để giảm blast radius.
5. Bật scan lỗ hổng image trong CI (Trivy/Grype/Docker Scout).

```bash
docker run   --read-only   --tmpfs /tmp:rw,noexec,nosuid,size=64m   --memory=512m --cpus=1.0 --pids-limit=256   --cap-drop=ALL   myapp:1.0.0
```

## 13) Logging, metrics và observability

- Ghi log ra stdout/stderr, để platform thu thập.
- Dùng logging driver hợp lý (json-file/fluentd/gelf/awslogs...).

```bash
docker logs -f <container>
docker stats

docker inspect <container>
```

## 14) Quản lý tài nguyên và dọn rác

```bash
docker system df
docker image prune -f
docker container prune -f
docker volume prune -f
# Cẩn thận trước khi dùng:
docker system prune -a --volumes
```

- Không lạm dụng prune trên production khi chưa đánh giá ảnh hưởng.

## 15) CI/CD với Docker

1. Build image theo commit SHA + semver tag.
2. Scan lỗ hổng trước khi push registry.
3. Ký image (cosign) nếu tổ chức yêu cầu supply chain security.
4. Triển khai kiểu rolling/blue-green/canary để giảm downtime.

## 16) Phiên bản và tagging strategy

- Gợi ý tag: app:1.4.2, app:1.4, app:latest (chỉ cho dev).
- Luôn có immutable tag theo commit: app:sha-<gitsha>.
- Production nên deploy bằng digest để đảm bảo bất biến.

```bash
docker pull ghcr.io/org/app@sha256:<digest>
```

## 17) Troubleshooting Docker thực chiến

1. Container crash loop -> xem docker logs + exit code.
2. Không kết nối DB -> kiểm tra network, DNS service name, port, credentials.
3. Image quá to -> dùng multi-stage, .dockerignore, giảm layer thừa.
4. Permission denied -> check UID/GID, mount path, file owner.
5. Ứng dụng không nhận SIGTERM -> sửa entrypoint/CMD, xử lý graceful shutdown.

```bash
docker ps -a
docker logs <id>
docker inspect <id> | jq '.[0].State'
docker exec -it <id> sh
```

## 18) Docker vs Podman vs Kubernetes (nhìn nhanh)

- Docker/Podman: runtime + tooling build/run container trên host.
- Kubernetes: orchestration distributed (scheduling, service discovery, self-healing).
- Có thể build image bằng Docker rồi chạy trên Kubernetes mà không mâu thuẫn.

## 19) Checklist production trước khi chạy container

```
[ ] Image build reproducible, có tag immutable
[ ] Không chứa secret trong image/env hardcode
[ ] Chạy non-root, giới hạn CPU/RAM/pids
[ ] Có healthcheck + readiness/liveness (nếu orchestrator hỗ trợ)
[ ] Có log/metric/alert
[ ] Có rollback plan rõ ràng
[ ] Đã scan security và xử lý CVE quan trọng
```

## 20) Nguồn tài liệu quốc tế nên ưu tiên

- Docker official docs: docs.docker.com
- Compose Specification: compose-spec.io
- OCI Image/Runtime spec: opencontainers.org
- containerd docs: containerd.io/docs
- CNCF security/supply chain guidance (SBOM, signing, provenance).

## 21) Lộ trình học Docker 14 ngày (gợi ý)

1. Ngày 1-3: image/container/lệnh cơ bản + Dockerfile simple.
2. Ngày 4-6: multi-stage, build cache, .dockerignore.
3. Ngày 7-9: Compose + network + volume + debug.
4. Ngày 10-12: security hardening + scan vulnerabilities.
5. Ngày 13-14: CI/CD và deploy thử lên môi trường staging.

## 22) Cheat sheet nhanh

```
# Build & run
docker build -t app:dev .
docker run --rm -p 3000:3000 app:dev

# Inspect
docker ps -a
docker logs -f app
docker exec -it app sh
docker inspect app

# Cleanup
docker image prune -f
docker container prune -f
docker volume prune -f

# Compose
docker compose up -d
docker compose logs -f
docker compose down
```

## 23) Kết luận

Docker giúp chuẩn hóa vòng đời ứng dụng cực mạnh, nhưng hiệu quả thật sự đến từ tiêu chuẩn team: Dockerfile sạch, image nhỏ, bảo mật ngay từ CI, giám sát đầy đủ và rollback nhanh khi có sự cố.