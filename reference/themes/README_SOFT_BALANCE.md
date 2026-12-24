# THEME SOFT BALANCE — theme.bravotheme (cân bằng, hài hòa)

File: `theme_soft_balance.bravotheme`

## Mục tiêu
Khắc phục các lần trước:
- **Light**: quá sáng, không đẹp.
- **Navy/Vibrant**: sidebar tối thui, vùng user tối đen.

**Soft Balance** = cân bằng: sidebar **xám xanh dịu** (không quá sáng, không tối), chữ đậm rõ, accent xanh tươi.

## Bảng màu sidebar (cân bằng)

| Thành phần | Nền | Chữ |
|---|---|---|
| **Sidebar** | Xám xanh dịu `#E9EFF5` | Đậm `#3D4F63` |
| Group inactive | Xám xanh `#D3DFEC` | Đậm `#3D4F63` |
| **Item active** | Xanh `#2E86DE` | **Trắng** |
| Item hover | Xanh nhạt `#E3EAF3` | Đậm |
| Category active | Xanh `#2E86DE` | Trắng |
| Category hover | Xanh `#1B6EC2` | Trắng |

## Màu widget/dashboard (hài hòa)

| Thành phần | Màu |
|---|---|
| Widget Title | Xanh `#2E86DE` + chữ trắng |
| Widget Title focus | Teal `#17B3A3` + chữ trắng |
| ColumnHeader | Xanh nhạt `#E3EAF3` + chữ đậm |
| Nền app | Sáng dịu `#F7F9FC` |
| Chart palette | Xanh, teal, amber, green, coral |

## Lý do vùng user cuối sidebar
File `.bravotheme` **không có mục User/Login riêng** — vùng user thường do phần cứng app (hoặc Navigator) control. Với theme này, **Navigator nền sáng dịu** → vùng cuối sidebar sẽ sáng theo, không còn tối đen.

## Cách dùng
1. Copy `theme_soft_balance.bravotheme` vào thư mục theme Bravo.
2. Chọn theme trong cấu hình giao diện.

## Ghi chú
- Giữ cấu trúc XML file mẫu.
- Không động SQL.