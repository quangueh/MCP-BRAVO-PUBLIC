# THEME DEEP SOFT TYPOGRAPHY — theme.bravotheme

File: `theme_deep_soft_typography.bravotheme`
Giữ màu **Deep Soft** (sidebar đậm vừa) + **tinh chỉnh phân cấp chữ** đẹp hơn.

## Phân cấp chữ (fontStyle + nFontScale)

| Thành phần | fontStyle | nFontScale | Vai trò |
|---|---|---|---|
| **Category** (sidebar) | Bold | **1.05** | Nhóm menu nổi bật |
| **Group** | Bold | 0.95 | Phân nhóm con |
| **Item** | Regular → Bold (active) | 1.0 | Nội dung menu |
| **Widget Title** | Bold | **1.1** | Tiêu đề widget lớn nhất |
| **Widget Subtitle** | Regular | 0.85 | Phụ đề nhỏ |
| **ColumnHeader** | Bold | 1.0 | Đầu cột bảng |
| **TabStrip** (dashboard) | Bold | 1.05 | Tab nổi bật |
| **Chart Axis/Label/Legend** | — | 0.85 | Chú thích nhỏ gọn |

## Điểm hay
- **Phân cấp rõ 3 tầng**: Category/Title lớn → Group/Item vừa → Subtitle/Legend nhỏ.
- Active item **Bold** để nổi bật khi chọn.
- Không đổi màu (giữ Deep Soft đã ưng).

## Lưu ý
- `.bravotheme` **không chọn được font family** (Segoe UI...) — chỉ tinh chỉnh đậm/nhạt + tỷ lệ.
- Font family thật đặt ở cấu hình client Bravo (không phải theme).

## Cách dùng
1. Copy `theme_deep_soft_typography.bravotheme` vào thư mục theme Bravo.
2. Chọn theme trong cấu hình giao diện.

## Ghi chú
- Chỉ dùng thẻ hợp lệ (không `backColorEffect`/`backColorGradient` → không lỗi).
- Không động SQL.