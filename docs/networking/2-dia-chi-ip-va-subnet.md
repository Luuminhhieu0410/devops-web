---
sidebar_position: 2
sidebar_label: "2 Địa chỉ IP và Subnet"
---

# 2. Địa chỉ IP và Subnet

## **Địa chỉ IP: Nền Tảng của Mọi Kết Nối**

### **IP Là Gì và Tại Sao Quan Trọng?**

**Địa chỉ IP (Internet Protocol)** là định danh duy nhất cho thiết bị trong mạng, giống như địa chỉ nhà. Nó quyết định cách dữ liệu di chuyển giữa server, client, và cloud.

- **IPv4**: 32-bit, dạng thập phân (ví dụ: `192.168.1.10`), giới hạn ~4.3 tỷ địa chỉ.
- **IPv6**: 128-bit, dạng hexa (ví dụ: `2001:0db8::1`), gần như vô hạn, đang dần phổ biến.

**Trong DevOps**: IP giúp định tuyến lưu lượng giữa runner CI/CD, database, và load balancer. Hiểu IP là bước đầu để làm chủ mạng.

### **IP Công Cộng vs IP Riêng**

- **IP công cộng**: Dùng trên Internet, được cấp bởi ISP (ví dụ: `8.8.8.8` – DNS Google).
- **IP riêng**: Dùng trong mạng nội bộ, không định tuyến được qua Internet:
    - `10.0.0.0 - 10.255.255.255` (10.0.0.0/8).
    - `172.16.0.0 - 172.31.255.255` (172.16.0.0/12).
    - `192.168.0.0 - 192.168.255.255` (192.168.0.0/16).

**Ứng dụng**: Trong hệ thống DevOps, IP riêng thường dùng cho mạng nội bộ (VPC, LAN), kết hợp NAT để ra Internet.

## **Subnetting: Nghệ Thuật Chia Mạng**

### **Subnetting Là Gì?**

**Subnetting** là quá trình chia một mạng lớn thành các mạng con (subnet) nhỏ hơn. Điều này giúp:

- Tăng hiệu quả sử dụng IP.
- Giảm xung đột mạng (broadcast domain nhỏ hơn).
- Tăng bảo mật (cô lập lưu lượng).

**Ví dụ thực tế**: Một team DevOps cần mạng cho 3 microservices (web, API, DB). Thay vì dùng `192.168.1.0/24` cho tất cả, họ chia thành 3 subnet riêng biệt.

### **Cách Tính Subnet Thủ Công**

Subnetting dựa trên **subnet mask** – dãy bit xác định phần mạng và phần host trong địa chỉ IP.

- **Subnet mask dạng thập phân**: `255.255.255.0` (24 bit cho mạng, 8 bit cho host).
- **Số host**: 2^(số bit host) – số bit mượn

**Example:**

Mạng gốc: 192.168.10.0/27

1. Số subnet
2. Số host/subnet
3. Các subnet

**Bước tính toán:**

1. Hiểu /27 là gì

```jsx
27 nghĩa là:
→ 27 bit dùng cho NETWORK
→ còn lại dùng cho HOST
```

Số bit host

```jsx
s32 − 27 = 5 bit host
```

1. Viết subnet từ mask

```jsx
11111111.11111111.11111111.11100000
27 bit 1
5 bit 0
```

Đổi sang thập phân

```jsx
11100000 => 224
=> Subnet mask: 255.255.255.224
```

1. Tính block size

```jsx
block size = 256 - subnet_mask_octet
=> 256 - 224 = 32
```

Mỗi subnet cách nhau 32 địa chỉ

1. Liệt kê các subnet

```jsx
0
32
64
96
128
160
192
224
=> subnet
192.168.10.0
192.168.10.32
192.168.10.64
192.168.10.96
192.168.10.128
192.168.10.160
192.168.10.192
192.168.10.224
```

## **CIDR Là Gì? Cách Hiện Đại để Chia Mạng**

**CIDR (Classless Inter-Domain Routing)** thay thế subnetting truyền thống (Class A, B, C) bằng ký hiệu `/n` linh hoạt hơn.

- **Ý nghĩa**: `/24` = 24 bit cho mạng, 8 bit cho host.
- **Ví dụ**: `10.0.0.0/16` = 65,536 địa chỉ, có thể chia thành nhiều subnet nhỏ hơn.

| **So sánh:** | **Class** | **Dải IP** | **Mask** | **Số host** |
| --- | --- | --- | --- | --- |
| Class A | 10.0.0.0/8 | 255.0.0.0 | 16M |  |
| Class B | 172.16.0.0/16 | 255.255.0.0 | 65K |  |
| Class C | 192.168.1.0/24 | 255.255.255.0 | 254 |  |
| CIDR | 192.168.1.0/26 | 255.255.255.192 | 62 |  |

**Ứng dụng trong DevOps**: CIDR giúp thiết kế mạng cloud (VPC) linh hoạt, ví dụ: chia `10.0.0.0/16` thành subnet cho production, staging, và testing.

## **Thực Hành: Chia Subnet cho Hệ Thống DevOps**

Hãy thử thiết kế mạng cho 3 microservices:

1. **Mạng gốc**: `192.168.1.0/24` (256 địa chỉ).
2. **Yêu cầu**: 3 subnet, mỗi subnet tối đa 60 host.
3. **Tính toán**:
    - Mượn 2 bit → `/26`, mỗi subnet 64 địa chỉ (62 host).
    - Subnet:
        - Web: `192.168.1.0 - 192.168.1.63`
        - API: `192.168.1.64 - 192.168.1.127`
        - DB: `192.168.1.128 - 192.168.1.191`
4. **Kiểm tra**: Dùng `ipcalc 192.168.1.0/26` (Linux) hoặc calculator online.