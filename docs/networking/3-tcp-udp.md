---
sidebar_position: 3
sidebar_label: "3 TCP, UDP"
---

# 3. TCP, UDP

## **Giao thức Mạng: TCP và UDP Là Gì?**

Ở tầng Transport (tầng 4 OSI), **TCP (Transmission Control Protocol)** và **UDP (User Datagram Protocol)** chịu trách nhiệm vận chuyển dữ liệu giữa các thiết bị. Chúng quyết định cách dữ liệu được chia nhỏ, gửi đi, và tái tạo.

- **TCP**: Đáng tin cậy, có thứ tự, dùng cho HTTP, SSH, database.
- **UDP**: Nhanh, không đảm bảo thứ tự, dùng cho streaming, DNS.

**Trong DevOps**: Hiểu TCP và UDP giúp tối ưu hiệu năng và debug lỗi mạng nhanh chóng.

## **TCP Chuyên Sâu: Cơ Chế Đảm Bảo Độ Tin Cậy**

### **TCP Handshake Là Gì?**

TCP sử dụng **3-way handshake** để thiết lập kết nối:

1. **SYN**: Client gửi gói SYN (synchronize) đến server.
2. **SYN-ACK**: Server trả lời SYN-ACK (acknowledge).
3. **ACK**: Client gửi ACK, kết nối được thiết lập.

**Ví dụ**: Khi SSH vào server (`ssh user@server`), TCP handshake đảm bảo kết nối ổn định trước khi truyền dữ liệu.

### **Các Tính Năng Chính của TCP**

- **Đảm bảo thứ tự**: Dữ liệu đến đúng thứ tự nhờ sequence number.
- **Kiểm soát luồng (Flow Control)**: Dùng window size để tránh quá tải.
- **Kiểm soát tắc nghẽn (Congestion Control)**: Giảm tốc độ khi mạng nghẽn (thuật toán như TCP Reno, Cubic).
- **Retransmission**: Gửi lại gói tin bị mất.

**Ứng dụng trong DevOps**: TCP phù hợp cho pipeline CI/CD (push code, sync database) vì cần độ tin cậy cao.

**Nhược điểm**: Overhead lớn (header 20 byte), chậm hơn UDP trong mạng không ổn định.

## **UDP Chuyên Sâu: Tốc Độ Đánh Đổi Độ Tin Cậy**

### **UDP Hoạt Động Thế Nào?**

UDP không có handshake hay kiểm soát luồng – nó chỉ “bắn” dữ liệu đi:

- **Header nhỏ**: Chỉ 8 byte (so với 20 byte của TCP).
- **Không thứ tự**: Gói tin có thể đến lộn xộn hoặc mất.
- **Không retransmission**: Mất gói là mất luôn.

**Ví dụ**: DNS query dùng UDP vì nhanh, chỉ cần 1 gói tin nhỏ.

### **UDP Hiệu Năng Cao Khi Nào?**

- **Streaming**: Video call (Zoom) chấp nhận mất gói để giữ tốc độ.
- **Real-time**: Game online, IoT cần phản hồi tức thời.
- **DevOps**: Monitoring tools (Prometheus scrape qua UDP) ưu tiên tốc độ.

**Nhược điểm**: Không phù hợp cho dữ liệu quan trọng (file transfer, database sync).

## **TCP vs UDP: So Sánh Chi Tiết**

| **Tiêu chí** | **TCP** | **UDP** |
| --- | --- | --- |
| Độ tin cậy | Cao (retransmission) | Thấp (no retry) |
| Tốc độ | Chậm hơn (overhead) | Nhanh hơn (nhẹ) |
| Kết nối | Có handshake | Không handshake |
| Ứng dụng DevOps | CI/CD, SSH, DB sync | DNS, monitoring |
| Header size | 20 byte | 8 byte |

**Tình huống thực tế**: Một hệ thống log tập trung (ELK) dùng TCP để gửi log từ agent về server, nhưng monitoring latency dùng UDP để giảm tải.

## **Thực Hành: Debug TCP và UDP với Netcat**

### **Test TCP**

1. **Server**: Mở terminal, chạy:
    
    ```
    nc -l 12345
    ```
    
2. **Client**: Mở terminal khác, gửi dữ liệu:
    
    ```bash
    echo "Hello TCP" | nc 127.0.0.1 12345
    ```
    
3. Kết quả: Server nhận được “Hello TCP”.

### **Test UDP**

1. **Server**: Chạy:
    
    ```
    nc -u -l 12345
    ```
    
2. **Client**: Gửi:
    
    ```
    echo "Hello UDP" | nc -u 127.0.0.1 12345
    ```
    
3. Kết quả: Server nhận nếu không mất gói.