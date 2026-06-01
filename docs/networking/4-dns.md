---
sidebar_position: 4
sidebar_label: "4 DNS"
---

# 4. DNS

## **DNS Là Gì và Tại Sao Quan Trọng trong DevOps?**

**DNS (Domain Name System)** là “danh bạ Internet”, chuyển đổi tên miền (như `google.com`) thành địa chỉ IP (như `142.250.190.14`). Trong DevOps, DNS là huyết mạch kết nối:

- **Pipeline CI/CD**: Resolve tên miền của registry (Docker Hub, S3).
- **Microservices**: Tìm IP của service khác trong cluster.
- **Monitoring**: Kết nối đến domain của tool như Prometheus.

**Ví dụ thực tế**: Một job deploy thất bại vì DNS server không phản hồi, dẫn đến timeout khi pull image từ `registry.example.com`. Hiểu DNS giúp bạn xử lý nhanh những lỗi này.

## **DNS Hoạt Động Thế Nào?**

### **Quy Trình Phân Giải Tên**

Khi gõ `google.com` vào browser, đây là cách DNS tìm IP:

1. **Resolver**: Máy hỏi DNS server cục bộ (thường trong `/etc/resolv.conf`).
2. **Root Server**: Nếu không biết, resolver hỏi 1 trong 13 root server toàn cầu.
3. **TLD Server**: Root trả về server quản lý `.com` (Top-Level Domain).
4. **Authoritative Server**: TLD trả về server của `google.com`.
5. **IP**: Resolver nhận IP và trả lại cho máy bạn.

**Thời gian**: Thường dưới 100ms nhờ cache.

### **Các Thành Phần Chính**

- **A Record**: Ánh xạ tên miền sang IPv4 (ví dụ: `google.com → 142.250.190.14`).
- **AAAA Record**: Tương tự cho IPv6.
- **CNAME**: Alias từ tên miền này sang tên khác (ví dụ: `www.google.com → google.com`).
- **TTL (Time to Live)**: Thời gian cache record (giây).

**Trong DevOps**: TTL thấp (như 60s) giúp cập nhật IP nhanh khi server đổi, nhưng tăng tải DNS.

## **DNS và DevOps: Ứng Dụng Thực Tế**

### **Tối Ưu Pipeline**

- **CDN**: Dùng DNS để định tuyến lưu lượng đến edge server gần nhất.
- **Load Balancing**: DNS round-robin trả về nhiều IP (như `app.example.com → 10.0.0.1, 10.0.0.2`).

### **Debug Hệ Thống**

- **DNS Propagation**: Khi đổi IP, thời gian cập nhật toàn cầu có thể gây lỗi.
- **Internal DNS**: Dùng trong mạng nội bộ (như `db.local` trong VPC).

**Ví dụ**: Một hệ thống microservices bị chậm vì DNS resolve `api.internal` mất 5 giây do cấu hình sai server nội bộ.

## **Thực Hành: Debug DNS với Dig và Nslookup**

### **Dùng `dig` để Phân Tích**

1. Chạy:
    
    ```bash
    dig google.com
    ```
    
    - Kết quả:
        
        ```
        ANSWER SECTION:
        google.com.  300  IN  A  142.250.190.14
        ```
        
        - TTL: 300s, IP: `142.250.190.14`.
2. Debug sâu hơn:
    
    ```bash
    dig +trace google.com
    ```
    
    - Hiển thị toàn bộ quá trình từ root → TLD → authoritative.

### **Dùng `nslookup` Kiểm Tra**

1. Chạy:
    
    ```bash
    nslookup google.com
    ```
    
    - Kết quả: IP và server DNS trả lời.
2. Test server cụ thể:
    
    ```bash
    nslookup google.com 8.8.8.8
    ```
    
    - Dùng DNS Google để kiểm tra.