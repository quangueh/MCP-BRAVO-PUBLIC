# THEME VIBRANT — theme.bravotheme (màu tươi sáng, đẹp từng mục)

File: `theme_vibrant.bravotheme`

## Đã sửa lỗi "nhóm con chữ đen thui"
- **Nguyên nhân**: các `textColor` của Group/Item con không đủ sáng trên nền sidebar đậm → chữ tối, đen thui.
- **Đã sửa**: **tất cả textColor của Group/Item = trắng / xanh sáng** (F0F6FF, D4E5FF, BFD9FF) — luôn đọc rõ trên nền navy.

## Mỗi mục một màu tươi sáng

| Trạng thái | Màu nền | Chữ |
|---|---|---|
| **Category active** | Xanh dương `#00A8E8` | Trắng |
| **Category focus/hover** | Cyan `#00B4D8` | Trắng |
| **Group active** | Cyan `#00B4D8` | Trắng |
| **Group inactive** | Navy `#243B5C` | **Xanh sáng `#D4E5FF`** (không đen) |
| **Item active** | Xanh lá `#4ECB71` | Trắng |
| **Item focus** | Đỏ cam `#FF6B6B` | Trắng |
| **Item hover** | Tím `#6C63FF` | Trắng |
| **Item text (thường)** | — | **Trắng/xanh sáng `#F0F6FF`** |

## Bảng màu tổng thể

| Vai trò | Hex |
|---|---|
| Sidebar nền | `#16202E` (navy đậm) |
| Group nền | `#243B5C` |
| **Xanh dương** | `#00A8E8` |
| **Cyan** | `#00B4D8` |
| **Xanh lá** | `#4ECB71` |
| **Tím** | `#6C63FF` |
| **Cam** | `#FF9F43` |
| **Đỏ** | `#FF6B6B` |
| **Vàng** | `#FFD93D` |
| Widget Title | Xanh `#00A8E8` + chữ trắng |
| Widget Title focus | Cam `#FF9F43` + chữ trắng |
| Chart palette | Xanh/lá/cyan/tím/cam/đỏ |

## Điểm hay
- **Không còn mục nào chữ đen** — Group/Item luôn trắng hoặc xanh sáng.
- **Mỗi trạng thái một màu tươi** (active xanh, hover tím, focus đỏ) — dễ nhận biết.
- Nền sidebar đậm tương phản mạnh với chữ sáng.

## Cách dùng
1. Copy `theme_vibrant.bravotheme` vào thư mục theme Bravo.
2. Chọn theme trong cấu hình giao diện.

## Ghi chú
- Giữ cấu trúc XML file mẫu.
- Không động SQL.