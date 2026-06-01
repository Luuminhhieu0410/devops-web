---
sidebar_position: 1
sidebar_label: "CI-CD GitLab Runner"
---

# CI-CD GitLab Runner

# CI/CD với GitLab Runner toàn tập – Bản thực chiến cho team DevOps

Tài liệu này tổng hợp từ GitLab Docs (CI/CD, Runners, Auto DevOps, Security Scans), Docker/Kubernetes docs và các best practices triển khai production. Nội dung được dịch, chuẩn hóa và tổ chức theo hướng áp dụng thực tế.

Mục tiêu: giúp team thiết kế pipeline ổn định, chạy nhanh, an toàn, dễ scale và dễ debug.

> Tư tưởng cốt lõi: pipeline tốt không chỉ “build thành công”, mà phải có kiểm soát chất lượng, bảo mật, rollback và khả năng mở rộng.
> 

## 1) CI/CD là gì trong GitLab?

- CI (Continuous Integration): tự động build + test mỗi khi có commit/MR.
- CD (Continuous Delivery/Deployment): tự động đóng gói và triển khai theo rule.
- GitLab CI dùng file .gitlab-ci.yml để mô tả toàn bộ pipeline.
- GitLab Runner là agent thực thi job của pipeline.

## 2) GitLab Runner: kiến trúc và executor

- Runner có thể là Shared Runner (dùng chung) hoặc Specific/Group Runner (riêng project/team).
- Executor phổ biến: shell, docker, docker+machine, kubernetes.
- Khuyến nghị production: Docker hoặc Kubernetes executor để cách ly tốt hơn shell.

```
GitLab -> Pipeline -> Job Queue -> Runner -> Executor -> Build/Test/Deploy
```

## 3) Cài và đăng ký GitLab Runner

### Ubuntu (ví dụ nhanh)

```bash
curl -L --output /tmp/gitlab-runner.deb https://gitlab-runner-downloads.s3.amazonaws.com/latest/deb/gitlab-runner_amd64.deb
sudo dpkg -i /tmp/gitlab-runner.deb
sudo gitlab-runner register
```

- Khi register: nhập URL GitLab + registration token + chọn executor + image mặc định (nếu docker).
- Luôn đặt tags rõ ràng cho runner: docker, node, deploy, prod... để route job đúng máy.

## 4) Cấu trúc .gitlab-ci.yml cơ bản

```yaml
stages:
  - lint
  - test
  - build
  - security
  - deploy

variables:
  DOCKER_DRIVER: overlay2

lint:
  stage: lint
  image: node:20-alpine
  script:
    - npm ci
    - npm run lint

test:
  stage: test
  image: node:20-alpine
  script:
    - npm ci
    - npm test -- --ci

build:
  stage: build
  image: docker:27
  services:
    - docker:27-dind
  script:
    - docker build -t registry.example.com/app:$CI_COMMIT_SHA .
    - docker push registry.example.com/app:$CI_COMMIT_SHA

security_scan:
  stage: security
  image: aquasec/trivy:latest
  script:
    - trivy image --exit-code 1 --severity HIGH,CRITICAL registry.example.com/app:$CI_COMMIT_SHA

deploy_stg:
  stage: deploy
  script:
    - ./scripts/deploy-stg.sh $CI_COMMIT_SHA
  environment:
    name: staging
  rules:
    - if: '$CI_COMMIT_BRANCH == "main"'

```

## 5) Stages, jobs, rules, needs (tối ưu tốc độ pipeline)

- stage: nhóm logic theo thứ tự tổng quát.
- needs: cho phép job chạy song song sớm hơn thay vì đợi cả stage.
- rules: điều kiện chạy job linh hoạt hơn only/except (được khuyến nghị).

```yaml
unit_test:
  stage: test
  script: npm test

build_image:
  stage: build
  needs: ["unit_test"]
  script: docker build -t app:$CI_COMMIT_SHA .

```

## 6) Cache và artifacts

- cache: tăng tốc bằng cách giữ dependency giữa các job/pipeline.
- artifacts: lưu output của job (coverage report, binary, test result).

```yaml
cache:
  key: ${CI_COMMIT_REF_SLUG}
  paths:
    - node_modules/

build:
  script:
    - npm run build
  artifacts:
    paths:
      - dist/
    expire_in: 7 days

```

- Không cache bừa bãi; cache lớn quá sẽ làm pipeline chậm ngược lại.

## 7) Biến môi trường và secrets trong GitLab CI

- Lưu secrets trong CI/CD Variables (Masked + Protected).
- Không hardcode token/password trong .gitlab-ci.yml.
- Tách biến theo environment (dev/stg/prod).

```yaml
deploy_prod:
  stage: deploy
  script:
    - ./deploy.sh
  rules:
    - if: '$CI_COMMIT_TAG'
  environment:
    name: production

```

## 8) Pipeline strategy theo nhánh

1. Feature branch: chạy lint + test + scan nhẹ.
2. Merge Request: chạy đầy đủ test + security + preview environment.
3. Main branch: build artifact chính thức + deploy staging tự động.
4. Tag release: deploy production có approval/manual gate.

## 9) Deploy với environment, review apps, rollback

- GitLab Environments giúp theo dõi release theo môi trường.
- Review Apps: tạo môi trường tạm theo mỗi MR để QA/PO review nhanh.
- Rollback: giữ artifact/image của phiên bản trước để quay lại tức thì.

```yaml
deploy_review:
  stage: deploy
  script: ./scripts/deploy-review.sh
  environment:
    name: review/$CI_COMMIT_REF_SLUG
    on_stop: stop_review

stop_review:
  stage: deploy
  script: ./scripts/stop-review.sh
  when: manual
  environment:
    name: review/$CI_COMMIT_REF_SLUG
    action: stop

```

## 10) Docker-in-Docker (DinD) vs Kaniko/BuildKit

- DinD dễ triển khai nhưng cần cấu hình bảo mật cẩn thận.
- Kaniko/BuildKit thường phù hợp môi trường hạn chế privileged mode.
- Nếu dùng Kubernetes executor, cân nhắc build không cần daemon để an toàn hơn.

## 11) GitLab Runner trên Kubernetes

- Ưu điểm: scale tốt, isolate job theo pod, tận dụng autoscaling cluster.
- Khuyến nghị: giới hạn CPU/RAM cho job, set timeout, cleanup pod sau chạy.
- Dùng node selector/taint nếu có node build riêng.

## 12) Security trong CI/CD (bắt buộc production)

1. Bật SAST/Dependency Scanning/Container Scanning theo nhu cầu.
2. Không chạy runner shell trên host nhạy cảm.
3. Giới hạn runner chỉ nhận project/group được tin cậy.
4. Rotate token runner định kỳ.
5. Bảo vệ nhánh chính + bắt buộc MR review trước merge.

## 13) Quality gates và governance

- Thêm job kiểm tra quality: unit test pass, coverage >= ngưỡng, lint pass.
- Manual approval cho production deploy.
- Áp dụng CODEOWNERS để bắt buộc reviewer theo domain.

## 14) Monorepo pipeline (kỹ thuật thường dùng)

- Chạy job theo thay đổi thư mục bằng rules:changes để tiết kiệm thời gian.

```yaml
backend_test:
  stage: test
  script: cd backend && npm test
  rules:
    - changes:
        - backend/**

frontend_test:
  stage: test
  script: cd frontend && npm test
  rules:
    - changes:
        - frontend/**

```

## 15) Parent-child pipeline và reusable templates

- Dự án lớn nên tách pipeline thành nhiều file include để dễ bảo trì.
- Dùng child pipeline cho từng domain/service.

```yaml
include:
  - local: .gitlab/ci/common.yml
  - local: .gitlab/ci/deploy.yml

```

## 16) Tối ưu hiệu năng pipeline

- Dùng image build sẵn toolchain để giảm setup time.
- Tận dụng cache đúng key + tránh cache không cần thiết.
- Chia test song song (parallel matrix) nếu test suite lớn.
- Sử dụng needs để giảm thời gian chờ giữa stages.

## 17) GitLab Runner config.toml – điểm cần chú ý

- concurrent: số job chạy đồng thời trên runner.
- limit/request_concurrency: kiểm soát tải và polling.
- session_server, cache backend (S3/GCS) cho quy mô lớn.

```toml
concurrent = 8
check_interval = 0

[[runners]]
  name = "docker-runner"
  url = "https://gitlab.example.com"
  token = "REDACTED"
  executor = "docker"
  [runners.docker]
    image = "alpine:3.20"
    privileged = false
    shm_size = 0

```

## 18) Troubleshooting phổ biến

1. Job pending mãi: kiểm tra runner online/tag khớp/protected branch.
2. Docker build fail: kiểm tra quyền DinD, network DNS, registry auth.
3. Pipeline chậm: đo lại cache hit-rate, chia job song song, tối ưu image.
4. Deploy lỗi ngẫu nhiên: thêm retry có kiểm soát + idempotent script.
5. Runner disk đầy: dọn image/container cũ định kỳ + tách disk cache.

## 19) Mẫu pipeline production khuyến nghị

```yaml
stages: [verify, test, build, scan, release, deploy]

verify:
  stage: verify
  script: ["npm ci", "npm run lint", "npm run typecheck"]

test:
  stage: test
  script: ["npm test -- --ci"]

build:
  stage: build
  script: ["docker build -t registry/app:$CI_COMMIT_SHA .", "docker push registry/app:$CI_COMMIT_SHA"]

scan:
  stage: scan
  script: ["trivy image --exit-code 1 --severity HIGH,CRITICAL registry/app:$CI_COMMIT_SHA"]

release:
  stage: release
  when: manual
  script: ["./scripts/release.sh $CI_COMMIT_SHA"]

deploy_prod:
  stage: deploy
  when: manual
  allow_failure: false
  script: ["./scripts/deploy-prod.sh $CI_COMMIT_SHA"]
  environment: { name: production }

```

## 20) Checklist trước khi triển khai production

```
[ ] Runner tách biệt và được hardening
[ ] Secrets nằm trong GitLab Variables (masked/protected)
[ ] Branch protection + MR approval bật
[ ] Security scan chạy và có policy fail rõ ràng
[ ] Có rollback script + artifact/image phiên bản cũ
[ ] Có alert/monitoring sau deploy
[ ] Có runbook xử lý sự cố
```

## 21) Nguồn tài liệu quốc tế nên đọc

- GitLab CI/CD docs: docs.gitlab.com/ee/ci/
- GitLab Runner docs: docs.gitlab.com/runner/
- GitLab Environments/Review Apps docs.
- Docker docs (build, registry, image best practices).
- Kubernetes docs (nếu runner chạy trên K8s).
- OWASP/CIS guidance cho CI/CD security.

## 22) Lộ trình học CI/CD GitLab Runner (2 tuần)

1. Ngày 1-3: nắm .gitlab-ci.yml, stages, jobs, rules.
2. Ngày 4-6: cache/artifacts, Docker build, registry push.
3. Ngày 7-9: deploy staging + environments + review apps.
4. Ngày 10-12: security scanning + governance + approvals.
5. Ngày 13-14: tối ưu tốc độ pipeline + viết runbook sự cố.

## 23) Kết luận

CI/CD với GitLab Runner hiệu quả khi bạn kết hợp đúng 4 yếu tố: (1) pipeline rõ ràng và nhanh, (2) runner an toàn và ổn định, (3) kiểm soát chất lượng/bảo mật bắt buộc, (4) quy trình release/rollback chuẩn hóa. Làm tốt 4 yếu tố này, team sẽ deploy nhanh hơn mà vẫn an toàn production.