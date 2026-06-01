---
sidebar_position: 1
sidebar_label: "1 Cơ sở của networking"
---

# 1. Cơ sở của networking

## **Tại sao Networking Là Tâm Điểm của DevOps?**

Trong DevOps, mọi thứ đều xoay quanh tốc độ, hiệu quả và khả năng mở rộng. Nhưng nếu mạng không ổn định, tất cả sẽ sụp đổ. **Networking trong DevOps** không chỉ là kết nối – nó là huyết mạch của pipeline, microservices, và cloud.

- **Tối ưu hiệu năng**: Giảm latency khi push code lên registry.
- **Debug nhanh**: Phân biệt lỗi mạng (DNS chậm) hay lỗi ứng dụng.
- **Thiết kế bền vững**: Đảm bảo hệ thống sống sót qua lỗi mạng.

**Ví dụ thực chiến**: Một team DevOps gặp lỗi timeout khi deploy artifact lên S3. Sau khi debug, họ phát hiện DNS resolve mất 10 giây do cấu hình sai – một vấn đề mạng đơn giản nhưng làm gián đoạn cả pipeline.

Hiểu networking là bước đầu tiên để làm chủ DevOps. Vậy nó bắt đầu từ đâu?

## **Các Tầng Mạng: OSI và TCP/IP – Bạn Cần Biết Gì?**

Networking được chia thành các tầng để dễ hiểu và quản lý. Hai mô hình chính là **OSI (7 tầng)** và **TCP/IP (4 tầng)**.

### **Mô hình OSI**

1. **Physical**: Dây cáp, sóng Wi-Fi – nơi tín hiệu vật lý chạy.
2. **Data Link**: Truyền dữ liệu trong LAN qua MAC address.
3. **Network**: Định tuyến gói tin bằng IP.
4. **Transport**: Điều khiển luồng với TCP/UDP.
5. **Session**: Duy trì phiên kết nối.
6. **Presentation**: Mã hóa, nén dữ liệu.
7. **Application**: HTTP, DNS – nơi người dùng tương tác.

### **Mô hình TCP/IP**

1. **Link Layer**: Gộp Physical + Data Link (Ethernet).
2. **Internet Layer**: IP định tuyến gói tin.
3. **Transport Layer**: TCP/UDP quản lý dữ liệu.
4. **Application Layer**: HTTP, DNS, FTP.

**Bảng so sánh**:

| **Tầng** | **OSI** | **TCP/IP** | **Ví dụ** |
| --- | --- | --- | --- |
| Application | 7, 6, 5 | Application | HTTP request |
| Transport | 4 | Transport | TCP handshake |
| Network/Internet | 3 | Internet | IP routing |
| Link/Physical | 2, 1 | Link | Ethernet frame |

**Ví dụ**: Gõ `google.com`:

- **Application**: Browser gửi HTTP.
- **Transport**: TCP chia nhỏ dữ liệu.
- **Internet**: IP tìm đường đến server Google.
- **Link**: Ethernet truyền qua router.

Trong DevOps, debug ở tầng 3 (IP), 4 (TCP/UDP), và 7 (HTTP/DNS) nhiều nhất. Nhưng hiểu tầng thấp giúp xử lý lỗi phần cứng hoặc switch.

## **IP và MAC: Bộ Đôi Quyền Lực trong Networking**

### **IP Là Gì?**

- **IP (Internet Protocol)** là địa chỉ logic của thiết bị (ví dụ: `192.168.1.10`).
- **IPv4**: 32-bit, giới hạn 4 tỷ địa chỉ, đang chuyển sang IPv6.
- **IPv6**: 128-bit (ví dụ: `2001:0db8::1`), giải quyết thiếu hụt địa chỉ.
- **IP riêng**: `10.0.0.0/8`, `192.168.0.0/16` cho mạng nội bộ.

### **MAC Address Là Gì?**

- **MAC (Media Access Control)** là địa chỉ vật lý, cố định (ví dụ: `00:14:22:01:23:45`).
- Hoạt động ở tầng Data Link, không vượt qua router.
- Độc nhất cho mỗi card mạng.

**Hình dung**: IP như số điện thoại thay đổi được, MAC như dấu vân tay của thiết bị.

## **ARP Là Gì? Cơ Chế Kết Nối IP và MAC**

**ARP (Address Resolution Protocol)** giải quyết bài toán: “Tôi biết IP, nhưng MAC là gì?”

- **Cách hoạt động**:
    1. Máy A gửi broadcast: “Ai có IP 192.168.1.10?”
    2. Máy B trả lời: “Tôi, MAC là 00:14:22:01:23:45”.
    3. Máy A lưu vào ARP cache.
- **ARP cache**: Bộ nhớ tạm lưu cặp IP-MAC, tránh hỏi lại.

**Lỗi thực tế**: ARP cache lỗi (IP trùng) khiến runner CI/CD gửi dữ liệu sai máy, job thất bại. Dùng `arp -a` để kiểm tra.

## **Thực Hành: Debug Networking với ARP**

1. Mở terminal (Linux/Mac/Windows WSL).
2. Chạy: `arp -a`.
    - Kết quả: IP và MAC của thiết bị trong LAN (ví dụ: `192.168.1.1 - 00:14:22:01:23:45`).
3. Ping router: `ping 192.168.1.1`.
4. Chạy lại `arp -a` – xem cache cập nhật chưa.

**Công cụ debug**:

- `ipconfig` (Windows) hoặc `ifconfig` (Linux/Mac): Xem IP/MAC.
- `netstat -r`: Xem bảng định tuyến.

**Tips**: Nếu ping không cập nhật ARP, kiểm tra firewall hoặc thiết bị đích tắt.