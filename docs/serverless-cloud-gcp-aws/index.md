---
sidebar_position: 9
sidebar_label: "Serverless Cloud (GCP ⇆ AWS)"
---

# Serverless Cloud (GCP ⇆ AWS)

by: @Nguyễn Ngọc Trường 

## Serverless là gì?

Serverless = xây dịch vụ mà không phải quản lý máy chủ. Cloud provider lo chuyện provision, scale, patch hạ tầng; dev chỉ tập trung viết business logic, trả phí đúng theo lượng tài nguyên sử dụng (theo request/time).

Ưu điểm chính: auto-scale gần như vô hạn, chi phí pay-as-you-go, không cần đội vận hành server, tích hợp chặt với các dịch vụ managed khác (database, queue, auth, observability).

## Hiện trạng team: full GCP serverless

- Compute: Cloud Run + Cloud Functions đáp ứng microservice/API nhỏ rất nhanh, auto scale theo request.
- Data: Firestore/BigQuery dùng chế độ serverless nên không phải chăm cluster, performance đủ cho analytics near real-time.
- Messaging: Pub/Sub kết hợp Workflows giúp orchestrate job, xử lý event-driven smooth.

GCP cho trải nghiệm dev cực ổn định: deploy qua gcloud CLI/Cloud Build, stack monitoring tập trung trong Cloud Logging + Cloud Trace.

## Thử đổi gió: AWS serverless stack

Nếu cần bung sang AWS, bộ dịch vụ tương ứng như sau:

- AWS Lambda: function-as-a-service tương đương Cloud Functions nhưng runtime đa dạng, cold start đã cải thiện đáng kể (Provisioned Concurrency).
- Amazon API Gateway: front door cho REST/WebSocket, hỗ trợ throttling, auth (IAM, Cognito, Lambda authorizer).
- DynamoDB / Aurora Serverless: database serverless, scale tự động, latency thấp; có Global Tables replicate đa region.
- SQS + EventBridge + Step Functions: hệ thống hàng đợi, scheduler, orchestrator mạnh cho event-driven workflow.
- CloudWatch + X-Ray + CloudTrail: monitoring, tracing, audit tập trung.

## Điểm mạnh của AWS serverless

- Ecosystem đồ sộ: gần như dịch vụ nào cũng có phiên bản serverless (Aurora, OpenSearch, Redshift, EMR Serverless).
- Maturity & community: Lambda ra mắt từ 2014, hệ sinh thái plugin, framework (Serverless Framework, SST, AWS SAM, CDK) rất trưởng thành.
- Observability built-in: CloudWatch Metrics/Logs + Lambda Powertools giúp thêm tracing, structured logging cực nhanh.
- Multi-region/global story mạnh: từ API Gateway, DynamoDB Global Table cho tới CloudFront/Route53 đều hỗ trợ replicate worldwide.
- Pricing linh hoạt: tính theo request + duration, có Savings Plan/Compute Optimizer nếu scale lớn.

## Kết luận

Serverless giúp team chạy product nhanh, ít gánh nặng vận hành. GCP đang làm tốt nhiệm vụ đó cho chúng ta, nhưng AWS là lựa chọn đáng cân nhắc khi cần đa region, chuỗi dịch vụ chuyên sâu hơn hoặc muốn leverage cộng đồng rộng. Đề xuất: pick 1 feature mới, thử dựng PoC trên bộ Lambda + API Gateway + DynamoDB để đánh giá chi phí/độ phức tạp thực tế trước khi quyết định migration lớn.

Trong mô hình serverless, request đi qua một control plane (API Gateway/Event router), control plane tự phân bổ instance thực thi (container nhẹ hoặc Firecracker microVM). Lifecycle gồm 3 trạng thái chính: cold start (khởi tạo runtime), warm (chạy liên tục khi có lưu lượng), idle (đóng băng sau thời gian không request).

Billing được tính theo thời lượng thực thi * tài nguyên cấp phát (RAM/CPU) + số lượng request. Vì vậy nên viết hàm gọn, tách logic IO ra queue/background để tận dụng pay-per-use.

- Use case phù hợp: webhook, xử lý sự kiện Shopify, cron ngắn, ETL nhẹ, API CRUD scale theo traffic theo mùa.
- Use case nên tránh: job chạy lâu > 15 phút, workload cần socket lâu dài, ML training.

<aside>
💡 Khi thiết kế API serverless vẫn nên có lớp caching (Cloud CDN/Cloudflare) phía trước để giảm cold start trong giờ cao điểm.

</aside>

Stack GCP hiện tại của mình có những điểm đáng lưu ý:

1. Cloud Run cho microservice: build image qua Cloud Build, deploy bằng Cloud Deploy, hỗ trợ rolling update và MinInstances để tránh cold start.
2. Cloud Functions v2 cho event nhỏ: kết nối Pub/Sub, Firestore trigger, có thể bundle chung repo mono với Cloud Run.
3. Firestore + BigQuery: Firestore native mode đảm bảo RPO=0, BigQuery để aggregate log, Dataform để scheduler transform.
4. Workflows + Scheduler: orchestration cho cron (daily digest, báo giá) mà không cần server riêng.

Vấn đề gặp phải: monitoring cross-project chưa đồng nhất, Cloud Run limit bắt đầu rõ khi muốn VPC connector hoặc cold start vùng khác. Đây là động lực thử thêm AWS.

### Kiến trúc mẫu AWS serverless

Một flow tham khảo cho features realtime (ví dụ xử lý log Shopify):

1. Shopify gửi webhook -> Amazon API Gateway.
2. API Gateway gọi Lambda (Node.js/Golang). Lambda validate payload, push vào EventBridge bus.
3. EventBridge rule fan-out: lưu data gốc vào S3, publish summary lên SNS, trigger Step Functions cho pipeline xử lý nặng.
4. Step Functions orchestration: Lambda nhỏ gọi DynamoDB, Athena, OpenSearch tùy bài toán.
5. CloudWatch Alarms theo dõi error rate, gửi cảnh báo về Slack qua SNS.

### Code demo: Lambda + API Gateway

Ví dụ handler Node.js nhận webhook, validate HMAC, ghi log vào DynamoDB.

```jsx
import crypto from 'crypto';
import { DynamoDBClient, PutItemCommand } from '@aws-sdk/client-dynamodb';

const dynamo = new DynamoDBClient({ region: process.env.AWS_REGION });
const TABLE = process.env.TABLE_NAME;
const SECRET = process.env.SHOPIFY_SECRET;

const verifySignature = (rawBody, signature) => {
  const hmac = crypto
    .createHmac('sha256', SECRET)
    .update(rawBody, 'utf8')
    .digest('base64');
  return crypto.timingSafeEqual(Buffer.from(hmac), Buffer.from(signature || ''));
};

export const handler = async (event) => {
  const rawBody = event.body || '';
  const signature = event.headers['x-shopify-hmac-sha256'];
  if (!verifySignature(rawBody, signature)) {
    return { statusCode: 401, body: 'invalid signature' };
  }

  const payload = JSON.parse(rawBody);
  await dynamo.send(new PutItemCommand({
    TableName: TABLE,
    Item: {
      pk: { S: `${payload.shop_id}#${payload.id}` },
      sk: { S: new Date().toISOString() },
      data: { S: JSON.stringify(payload) }
    }
  }));

  return { statusCode: 200, body: 'ok' };
};
```

Triển khai bằng AWS SAM hoặc CDK sẽ tự tạo API Gateway, Lambda, IAM role. Ví dụ SAM template tối giản:

```yaml
AWSTemplateFormatVersion: '2010-09-09'
Transform: AWS::Serverless-2016-10-31
Resources:
  WebhookFn:
    Type: AWS::Serverless::Function
    Properties:
      CodeUri: ./src
      Handler: index.handler
      Runtime: nodejs20.x
      MemorySize: 128
      Timeout: 10
      Environment:
        Variables:
          TABLE_NAME: WebhookLogs
          SHOPIFY_SECRET: {{resolve:secretsmanager:shopify/webhook#secret}}
      Events:
        HttpApi:
          Type: HttpApi
          Properties:
            Path: /webhook
            Method: POST
  WebhookLogs:
    Type: AWS::DynamoDB::Table
    Properties:
      BillingMode: PAY_PER_REQUEST
      AttributeDefinitions:
        - AttributeName: pk
          AttributeType: S
        - AttributeName: sk
          AttributeType: S
      KeySchema:
        - AttributeName: pk
          KeyType: HASH
        - AttributeName: sk
          KeyType: RANGE
```

### Cấu trúc service mẫu

Gợi ý layout repository mono cho một service serverless tương thích cả GCP lẫn AWS:

```
serverless-service/
├── src/
│   ├── handlers/
│   │   ├── shopifyWebhook.ts
│   │   └── scheduledCleanup.ts
│   ├── lib/
│   │   ├── firestoreClient.ts
│   │   └── dynamoClient.ts
│   └── utils/
│       ├── env.ts
│       └── logger.ts
├── infra/
│   ├── gcp/
│   │   ├── cloudrun.Dockerfile
│   │   └── cloudworkflow.yaml
│   └── aws/
│       ├── template.yaml (SAM)
│       └── cdk/
│           └── lib/stack.ts
├── tests/
│   └── webhook.test.ts
├── package.json
└── README.md
```

Phần infra tách riêng cho từng provider để dùng chung code business. Có thể dùng Terragrunt/Atlantis để quản lý hạ tầng đa cloud.

Observability: dùng OpenTelemetry SDK gửi trace về Cloud Trace trên GCP, còn trên AWS attach Lambda Powertools để log JSON và capture trace X-Ray.

Security: lưu secrets vào Secret Manager (GCP) hoặc AWS Secrets Manager; sử dụng IAM least privilege cho Lambda role (chỉ PutItem vào table, publish SNS).

### So sánh nhanh GCP vs AWS serverless

| Tiêu chí | GCP | AWS |
| --- | --- | --- |
| Runtime | Cloud Run (container mọi ngôn ngữ), Cloud Functions (Node, Python, Go) | Lambda (25+ runtime, custom runtime qua Lambda Runtime API) |
| Cold start | Cloud Run min instances, Cloud Functions (2nd gen) nhanh hơn v1 | Provisioned Concurrency, SnapStart (Java) |
| Observability | Cloud Logging/Trace, Ops Agent | CloudWatch, X-Ray, Lambda Powertools |
| Multi-region | Cloud Run multi-region manual, Spanner cần licence | API Gateway global, DynamoDB Global Table, Aurora global |
| Tiêu chí | GCP | AWS |
| Runtime | Cloud Run (container bất kỳ), Cloud Functions (Node, Python, Go, Java) | Lambda (25+ runtime, custom runtime qua Runtime API) |
| Cold start | Min instances, second gen nhanh hơn v1 | Provisioned Concurrency, SnapStart cho Java |
| Observability | Cloud Logging, Trace, Ops Agent | CloudWatch, X-Ray, Lambda Powertools |
| Multi-region | Cloud Run deploy multi-region thủ công, Spanner native | API Gateway edge, DynamoDB Global Table, Aurora Global |

### Chi phí & vận hành

- GCP billing: Cloud Run tính theo CPU/Memory/Time, free tier 2 triệu request/tháng đủ cho PoC.
- AWS billing: Lambda 1M request + 400k GB-second free mỗi tháng; có Savings Plan 1-3 năm cho workload ổn định.
- Chi phí ẩn: network egress, log storage (CloudWatch logs giá khá cao), secret manager.

[Tài liệu tham khảo](https://devopsvn.tech/)

[GCP Billing Audit — Falcon Team (Apr 2026)](./gcp-billing-audit-falcon-team-apr-2026.md)