# THEME CORPORATE BLUE v2 — theme.bravotheme (bộ màu siêu đẹp, tương phản rõ)

File: `theme_corporate_blue_v2.bravotheme`

## Đã sửa lỗi "nền đè chữ / thanh panel mờ"
Bản v1 để một số thanh (Widget Title, Dashboard Tab) dùng **chữ xám nhạt trên nền sáng** → mờ.
Bản v2 **đảm bảo tương phản cao**:
- **Thanh panel có nền màu đậm + chữ TRẮNG** (không bao giờ mờ).
- Surface/nền chính dùng trắng, chữ xanh đậm.

## Bảng màu chính

| Vai trò | Hex | ARGB |
|---|---|---|
| Nền ứng dụng | `#F5F8FC` | -657156 |
| Surface (widget) | `#FFFFFF` | -1 |
| Viền | `#D9E2EC` | -2497812 |
| **Primary vivid** | `#2563EB` | -14326805 |
| Primary dark | `#1D4ED8` | -14856488 |
| Primary light | `#3B82F6` | -12877066 |
| **Sidebar navy** | `#1E2A4A` | -14800310 |
| Sidebar hover | `#2C3A5E` | -13878690 |
| Text chính | `#1E293B` | -14800581 |
| Text phụ | `#64748B` | -10193781 |
| Header light | `#E8F0FE` | -1511170 |
| **Thanh Title** | `#3B5BDB` | -12887077 |
| Accent bright | `#2196F3` | -14575885 |

## Điểm nổi bật (tương phản đảm bảo đọc rõ)

| Thành phần | Nền | Chữ |
|---|---|---|
| **Widget Title** | Xanh `#3B5BDB` | **TRẮNG** |
| **Widget Title active/focus** | Xanh `#2563EB`/`#2196F3` | **TRẮNG** |
| **Sidebar** | Navy `#1E2A4A` | Trắng/xanh nhạt |
| **Sidebar active** | Xanh `#2563EB` | **TRẮNG** |
| **Dashboard Tab active** | Xanh `#2563EB` | **TRẮNG** |
| **ColumnHeader** | Nền sáng `#E8F0FE` | Chữ đậm `#1E293B` |
| Chart palette | Dãy corporate: xanh, teal, tím, cam, đỏ | — |

## Cách dùng
1. Copy `theme_corporate_blue_v2.bravotheme` vào thư mục theme Bravo.
2. Chọn theme trong cấu hình giao diện.

## So sánh v1 vs v2
- **v1**: một số thanh chữ xám nhạt trên nền sáng → mờ.
- **v2**: thanh panel luôn nền màu + chữ trắng (hoặc nền sáng + chữ đậm) → **rõ ràng, không mờ**.

## Ghi chú
- Giữ cấu trúc XML file mẫu.
- Không động SQL.