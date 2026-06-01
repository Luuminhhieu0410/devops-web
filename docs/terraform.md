---
sidebar_position: 10
sidebar_label: "Terraform"
---

# Terraform

# Terraform toàn tập – Tài liệu thực hành từ cơ bản đến nâng cao

Tài liệu này tổng hợp kiến thức Terraform theo hướng thực chiến: hiểu đúng bản chất Infrastructure as Code, tổ chức code chuẩn, làm việc nhóm an toàn, CI/CD, bảo mật và vận hành ở môi trường production.

Mục tiêu: sau khi đọc, bạn có thể tự xây nền tảng Terraform ổn định cho team, tránh lỗi phổ biến và mở rộng lâu dài.

## 1) Terraform là gì? Khi nào nên dùng?

- Terraform là công cụ Infrastructure as Code (IaC) của HashiCorp: mô tả hạ tầng bằng code (HCL), rồi Terraform tạo/cập nhật/hủy theo code đó.
- Quy trình chuẩn: viết code -> terraform init -> terraform plan -> terraform apply.
- Lợi ích: chuẩn hóa môi trường, review bằng pull request, rollback có kiểm soát, audit lịch sử thay đổi.
- Nên dùng khi: có nhiều môi trường (dev/stg/prod), nhiều thành viên cùng thao tác, cần tự động hóa cloud/network/platform.
- Không phù hợp khi: chỉ cần thao tác thủ công rất nhỏ, hoặc tài nguyên tạm thời dùng một lần rồi bỏ.

## 2) Khái niệm cốt lõi cần nắm chắc

- Provider: plugin để Terraform làm việc với nền tảng (AWS, GCP, Azure, Cloudflare, GitHub, Kubernetes...).
- Resource: tài nguyên cụ thể (ví dụ aws_instance, aws_s3_bucket, google_compute_instance...).
- Data source: đọc dữ liệu có sẵn thay vì tạo mới.
- State (.tfstate): nguồn sự thật Terraform dùng để biết đang quản lý những gì.
- Plan: bản mô phỏng thay đổi trước khi apply.
- Module: gói reusable gồm resources/variables/outputs để tái sử dụng giữa nhiều project.

## 3) Cấu trúc project khuyến nghị cho team

```
terraform/
  modules/
    vpc/
    ecs-service/
    rds/
  live/
    dev/
      main.tf
      variables.tf
      outputs.tf
      backend.tf
      terraform.tfvars
    stg/
    prod/

```

- modules/: chứa logic tái sử dụng.
- live/: mỗi môi trường là một root module riêng (dev/stg/prod).
- Tách môi trường rõ ràng để tránh apply nhầm prod.

## 4) Quy trình làm việc an toàn (Team Workflow)

1. Tạo branch + pull request cho mọi thay đổi Terraform.
2. Chạy terraform fmt + validate + plan trong CI.
3. Review plan kỹ: tài nguyên nào tạo/sửa/xóa, có đụng dữ liệu quan trọng không.
4. Chỉ apply sau khi được duyệt.
5. Dùng remote state + state locking để tránh 2 người apply cùng lúc.

## 5) Remote State & Locking (bắt buộc cho production)

Không nên để state cục bộ trên máy cá nhân khi làm việc nhóm.

- AWS: S3 (state) + DynamoDB (lock).
- GCP: GCS bucket (state) + cơ chế lock theo backend/provider.
- Azure: Azure Storage (state).

```hcl
terraform {
  backend "s3" {
    bucket         = "my-tfstate-bucket"
    key            = "project/prod/terraform.tfstate"
    region         = "ap-southeast-1"
    dynamodb_table = "terraform-locks"
    encrypt        = true
  }
}
```

## 6) Biến, output, local và cách đặt tên

- variables.tf: khai báo biến đầu vào (type, default, validation).
- locals: chuẩn hóa naming/tag dùng lặp lại.
- outputs.tf: xuất giá trị cần dùng cho module khác hoặc CI.
- Đặt tên nhất quán: env-project-component (vd: stg-shop-api-alb).

```hcl
variable "environment" {
  type        = string
  description = "Môi trường triển khai"
  validation {
    condition     = contains(["dev", "stg", "prod"], var.environment)
    error_message = "environment phải là dev/stg/prod"
  }
}

locals {
  name_prefix = "${var.environment}-shop"
}

```

## 7) Module design chuẩn

- Một module chỉ nên giải quyết một bài toán rõ ràng (ví dụ: module VPC, module ECS service).
- Input rõ ràng, output vừa đủ, không expose thông tin nhạy cảm.
- Version hóa module bằng git tag/release để tránh thay đổi phá vỡ hệ thống.

## 8) Quản lý secrets đúng cách

- Không commit secrets vào git hoặc terraform.tfvars.
- Dùng secret manager (AWS Secrets Manager, SSM Parameter Store, GCP Secret Manager, Vault).
- Đánh dấu biến sensitive = true khi cần.

```hcl
variable "db_password" {
  type      = string
  sensitive = true
}

```

## 9) CI/CD cho Terraform (khuyến nghị)

- Bắt buộc check: terraform fmt -check, terraform init -backend=false, terraform validate.
- Tự động tạo plan cho mỗi PR và đính kèm artifact plan.
- Apply chỉ cho branch chính + có approval + bảo vệ môi trường production.
- Có thể dùng GitHub Actions/GitLab CI/Jenkins + Atlantis/Terraform Cloud.

## 10) Terraform Workspace vs tách thư mục môi trường

- Workspace phù hợp dự án nhỏ hoặc sandbox.
- Production team thường dễ kiểm soát hơn khi tách root module theo thư mục dev/stg/prod.
- Nếu dùng workspace, phải cực kỳ chặt chẽ để tránh apply sai workspace.

## 11) Các lệnh thực chiến quan trọng

```bash
terraform init
terraform fmt -recursive
terraform validate
terraform plan -out=tfplan
terraform apply tfplan
terraform destroy
terraform state list
terraform state show <resource>
terraform import <resource_address> <real_id>
terraform taint <resource_address>
terraform untaint <resource_address>
```

## 12) Drift, import và lifecycle

- Drift xảy ra khi tài nguyên bị chỉnh tay ngoài Terraform.
- Dùng terraform plan định kỳ để phát hiện drift.
- Dùng terraform import để đưa tài nguyên có sẵn vào quản lý IaC.
- Dùng lifecycle (prevent_destroy, ignore_changes) cho tài nguyên nhạy cảm.

```hcl
resource "aws_db_instance" "main" {
  # ...
  lifecycle {
    prevent_destroy = true
  }
}
```

## 13) Best practices production

- Luôn pin version provider và Terraform để tránh breaking changes bất ngờ.
- Tag đầy đủ tài nguyên: owner, env, project, cost_center.
- Không apply trực tiếp từ máy local vào prod nếu chưa có quy trình kiểm soát.
- Sao lưu state định kỳ và kiểm soát quyền truy cập state backend.
- Chia nhỏ stack hợp lý để giảm blast radius.

```hcl
terraform {
  required_version = ">= 1.6.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}
```

## 14) Những lỗi phổ biến và cách tránh

- Lỗi 1: hardcode thông tin môi trường -> dùng variables + tfvars theo env.
- Lỗi 2: một repo quản lý quá nhiều thứ -> tách stack theo domain (network/app/data).
- Lỗi 3: không review plan kỹ -> dễ xóa nhầm tài nguyên quan trọng.
- Lỗi 4: không lock state -> race condition khi nhiều người apply.
- Lỗi 5: dùng provider/latest bừa bãi -> dễ vỡ pipeline.

## 15) Lộ trình học Terraform nhanh nhưng chắc

1. Tuần 1: nắm HCL, resource/data/output, chạy local project đơn giản.
2. Tuần 2: module hóa + variables + remote backend + locking.
3. Tuần 3: CI/CD plan/apply + secrets + policy kiểm soát thay đổi.
4. Tuần 4: import tài nguyên thật + xử lý drift + tối ưu kiến trúc stack.

## 16) Tài liệu tham khảo chính thống (nên ưu tiên)

- Terraform Documentation: developer.hashicorp.com/terraform/docs
- Terraform Language Docs: cú pháp HCL, expressions, functions, meta-arguments.
- Terraform CLI Docs: init/plan/apply/state/import/workspace.
- Terraform Registry: modules/providers cộng đồng & chính chủ.
- Provider docs theo nền tảng (AWS/GCP/Azure/Kubernetes).

## 17) Mẫu checklist trước khi apply production

```
[ ] Đã chạy fmt + validate + plan thành công
[ ] Plan đã được review và approve
[ ] Đúng environment (prod/stg/dev)
[ ] Backend state + lock hoạt động bình thường
[ ] Không có thay đổi xóa tài nguyên quan trọng ngoài ý muốn
[ ] Đã có kế hoạch rollback nếu lỗi
[ ] Đã thông báo team liên quan trước khi apply
```

## 18) Kết luận

Terraform mạnh ở tính chuẩn hóa và khả năng mở rộng theo team. Thành công không chỉ nằm ở code, mà nằm ở quy trình: module tốt, state an toàn, review chặt, CI/CD rõ ràng và nguyên tắc bảo mật nghiêm túc.

Nếu cần, có thể mở rộng tiếp tài liệu này thành bộ template thực thi: chuẩn repo, convention đặt tên, checklist incident và pipeline mẫu cho dev/stg/prod.