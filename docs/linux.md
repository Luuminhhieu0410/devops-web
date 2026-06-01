---
sidebar_position: 4
sidebar_label: "Linux"
---

# Linux

# Linux toàn tập – Bản thực hành cho DevOps/Backend/SRE

Tài liệu này tổng hợp kiến thức Linux theo hướng thực chiến, tham chiếu từ hệ tri thức quốc tế như Linux man-pages, GNU Coreutils, kernel docs, systemd docs, OpenSSH docs, Debian/Ubuntu/RHEL docs, Arch Wiki, và các best practices vận hành sản xuất.

Mục tiêu: từ người mới đến trung cấp có thể làm việc tự tin trên Linux server, xử lý sự cố, bảo mật, tự động hóa và tối ưu vận hành.

> Lưu ý: Linux có nhiều distro (Ubuntu, Debian, RHEL, Rocky, AlmaLinux, Arch…). Câu lệnh lõi gần giống nhau, nhưng package manager và một số đường dẫn mặc định có thể khác.
> 

## 1) Linux là gì? Kiến trúc tổng quan

- Kernel: lõi hệ điều hành, quản lý CPU, RAM, process, I/O, network, filesystem.
- User space: shell, tools GNU, daemon (sshd, cron, systemd services), ứng dụng.
- Shell: lớp giao tiếp dòng lệnh (bash, zsh, fish).
- Filesystem hierarchy: chuẩn FHS cho cấu trúc thư mục /etc, /var, /usr, /home...

```
/
├── /bin, /sbin         # lệnh hệ thống cơ bản
├── /etc                # file cấu hình
├── /var                # dữ liệu thay đổi liên tục (log, spool, cache)
├── /usr                # ứng dụng và thư viện
├── /home               # dữ liệu user
├── /root               # home của root
├── /tmp                # file tạm
└── /opt                # phần mềm cài thêm
```

## 2) Các lệnh nền tảng phải thuộc lòng

```bash
pwd
ls -lah
cd /path
cp -a src dst
mv old new
rm -i file
mkdir -p path/to/dir
touch file.txt
cat file
less file
grep -R "keyword" .
find . -type f -name "*.log"
wc -l file
sort file | uniq -c
head -n 20 file
tail -f /var/log/syslog
```

- Mẹo: ưu tiên less/tail/grep thay vì mở file log quá lớn bằng editor.

## 3) Quyền truy cập: user, group, chmod, chown, sudo

- Linux dùng mô hình quyền r/w/x cho owner, group, others.

```bash
ls -l
chmod 640 secrets.txt
chmod +x deploy.sh
chown app:app /srv/app -R
id
groups
sudo -l
```

- Nguyên tắc bảo mật: least privilege – chỉ cấp đúng quyền cần thiết.

## 4) Process, service và systemd

```bash
ps aux | grep nginx
top
htop
pgrep -fa python
kill -15 <pid>
kill -9 <pid>   # chỉ dùng khi SIGTERM không hiệu quả
```

```bash
systemctl status nginx
systemctl start nginx
systemctl stop nginx
systemctl restart nginx
systemctl enable nginx
systemctl disable nginx
journalctl -u nginx -n 200 --no-pager
journalctl -xe
```

- Ưu tiên SIGTERM trước SIGKILL để ứng dụng có thời gian flush/cleanup.

## 5) Quản lý package theo distro

### Debian/Ubuntu (apt)

```bash
sudo apt update
sudo apt install -y curl git vim
sudo apt upgrade -y
apt-cache policy nginx
```

### RHEL/Rocky/Alma (dnf/yum)

```bash
sudo dnf makecache
sudo dnf install -y curl git vim
sudo dnf upgrade -y
```

### Arch (pacman)

```bash
sudo pacman -Syu
sudo pacman -S curl git vim
```

## 6) Networking căn bản đến nâng cao

```bash
ip a
ip route
ss -tulpen
ping 8.8.8.8
traceroute google.com
dig +short example.com
nslookup example.com
curl -I https://example.com
nc -vz 127.0.0.1 5432
```

- ss thay thế netstat trong hầu hết tình huống hiện đại.
- Luồng debug mạng: DNS -> route -> port mở -> firewall -> app logs.

## 7) SSH chuẩn production

```bash
ssh-keygen -t ed25519 -C "you@example.com"
ssh-copy-id user@server
ssh user@server
scp file user@server:/tmp/
rsync -avz ./app/ user@server:/srv/app/
```

```
# /etc/ssh/sshd_config (khuyến nghị)
PermitRootLogin no
PasswordAuthentication no
PubkeyAuthentication yes
MaxAuthTries 3

```

- Sau khi đổi sshd_config: sudo systemctl restart sshd (hoặc ssh).

## 8) Storage & filesystem

```bash
df -h
du -sh * | sort -h
lsblk
blkid
mount | column -t
```

- ext4, xfs là phổ biến; LVM dùng để linh hoạt mở rộng volume.

```
# /etc/fstab mẫu
UUID=<uuid> /data ext4 defaults,nofail 0 2
```

## 9) Logging, quan sát và chẩn đoán sự cố

```bash
dmesg -T | tail -n 100
journalctl -p err -n 100
journalctl --since "-1h"
free -h
vmstat 1 5
iostat -xz 1 3
uptime
```

- Checklist nhanh khi server chậm: CPU (top), RAM (free), disk IO (iostat), network (ss), app logs (journalctl).

## 10) Text tools nâng cao (grep/sed/awk/jq)

```bash
grep -E "ERROR|FATAL" app.log | tail -n 50
sed -n '1,120p' file.txt
awk '{print $1,$NF}' access.log | head
jq '.status,.message' response.json
```

- jq là công cụ cực mạnh khi làm việc với API JSON.

## 11) Bash scripting thực chiến

```bash
#!/usr/bin/env bash
set -euo pipefail

log(){ echo "[$(date +%F_%T)] $*"; }

if [[ ${EUID} -ne 0 ]]; then
  echo "Run as root"; exit 1
fi

log "Start deploy"
# ...
log "Done"
```

- set -euo pipefail giúp script fail-fast, giảm lỗi ngầm.
- Dùng shellcheck để lint script trước khi chạy production.

## 12) Cron, timer và tự động hóa

```
crontab -e
# m h dom mon dow cmd
*/15 * * * * /usr/local/bin/healthcheck.sh >> /var/log/healthcheck.log 2>&1
```

- Với hệ thống mới, systemd timer thường dễ quản lý/log tốt hơn cron.

## 13) Bảo mật Linux (baseline nên áp dụng)

1. Tắt SSH password, dùng key-based auth.
2. Không login root trực tiếp từ internet.
3. Cập nhật security patch định kỳ.
4. Bật firewall (ufw/firewalld/nftables).
5. Fail2ban cho dịch vụ exposed công khai.
6. Giới hạn sudo và audit lệnh quan trọng.
7. Theo dõi file integrity cho hệ thống nhạy cảm.

```bash
# UFW cơ bản (Ubuntu)
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp
sudo ufw allow 80,443/tcp
sudo ufw enable
sudo ufw status verbose
```

## 14) User management

```bash
sudo useradd -m -s /bin/bash deploy
sudo passwd deploy
sudo usermod -aG sudo deploy   # Debian/Ubuntu
sudo usermod -aG wheel deploy  # RHEL
sudo chage -l deploy
```

- Nên dùng SSH key riêng cho từng người để audit rõ ai thao tác gì.

## 15) Linux trong container/Kubernetes

- Container vẫn dùng kernel của host Linux; namespace + cgroups tạo cách ly.
- Debug container: xem process, file, network, quyền user runtime.

```bash
docker ps
docker exec -it <container> sh
kubectl get pods -A
kubectl logs <pod> -n <ns>
kubectl exec -it <pod> -n <ns> -- sh
```

## 16) Performance tuning cơ bản

- CPU-bound: kiểm tra process nóng, tối ưu app/threading.
- Memory-bound: xem cache/swap/OOM-killer, tối ưu giới hạn và cấu hình app.
- Disk-bound: kiểm tra iowait, loại disk, queue depth, filesystem options.
- Network-bound: MTU, DNS latency, TLS overhead, connection pool.

```bash
ulimit -n
sysctl -a | grep -E 'somaxconn|file-max|swappiness'
cat /proc/sys/net/core/somaxconn
```

## 17) Backup & khôi phục

- Không có backup được test restore = chưa có backup.

```bash
# backup thư mục bằng tar
sudo tar -czf /backup/app_$(date +%F).tar.gz /srv/app

# rsync incremental
rsync -a --delete /srv/app/ /backup/app_latest/
```

- Lưu backup ở vùng lưu trữ tách biệt máy chính.

## 18) Troubleshooting playbook (sự cố production)

1. Xác nhận phạm vi ảnh hưởng: 1 service hay toàn hệ thống.
2. Check health endpoint + logs + resource (CPU/RAM/disk/network).
3. Xác định thay đổi gần nhất (deploy/config/package/kernel).
4. Rollback hoặc giảm tải tạm thời (feature flag/read-only/hạ traffic).
5. Viết postmortem: timeline, root cause, action items.

## 19) Danh sách tài liệu quốc tế nên đọc (nguồn gốc nội dung)

- Linux man-pages project (man7.org).
- GNU Coreutils & Bash manuals (gnu.org).
- Kernel documentation (kernel.org/doc).
- systemd docs (freedesktop.org/software/systemd/man/).
- OpenSSH documentation (openssh.com/manual.html).
- Debian Administrator Handbook, Ubuntu Server Guide, RHEL docs.
- Arch Wiki (rất thực dụng cho troubleshooting).

## 20) Lộ trình học Linux 30 ngày (đề xuất)

1. Tuần 1: CLI cơ bản, filesystem, quyền user/group.
2. Tuần 2: process/systemd/network/logging.
3. Tuần 3: bash scripting, cron, package, backup.
4. Tuần 4: bảo mật, performance, troubleshooting production.

Mỗi ngày nên thực hành ít nhất 45–60 phút trên VM thật để nhớ lâu.

## 21) Cheat sheet nhanh

```
# system
uname -a
cat /etc/os-release
uptime

# disk
df -h
du -sh /var/* | sort -h

# memory/cpu
free -h
top

# network
ip a
ss -tulpen

# logs
journalctl -xe
journalctl -u nginx -n 200 --no-pager

# process
ps aux --sort=-%cpu | head

# permissions
ls -lah
chmod/chown

# package
apt|dnf|pacman
```

## 22) Kết luận

Linux không khó nếu học theo hệ thống: nắm core concepts, luyện command line mỗi ngày, luôn đọc log trước khi đoán. Với nền tảng vững, bạn có thể vận hành server ổn định và xử lý sự cố nhanh, an toàn.