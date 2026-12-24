# THEME MODERN COOL — theme.bravotheme (hiện đại, chuyên nghiệp)

File: `theme_modern_cool.bravotheme`

## Vì sao chọn bộ này
- **Soft Warm** trước hơi **vàng** → không hiện đại.
- **Modern Cool** dùng bảng màu **slate (xám xanh mát)** — phong cách SaaS hiện đại (giống Slack/Linear), **không vàng, không trắng loá, không tối**.

## Bảng màu (slate + blue)

| Vai trò | Hex | ARGB |
|---|---|---|
| Nền app | `#F1F5F9` | -920071 |
| Sidebar | `#E8EDF3` | -1511949 |
| Group | `#D0D9E3` | -3089949 |
| Item active | `#2563EB` | -14326805 |
| Widget Title | `#2563EB` | -14326805 |
| Text chính | `#1E293B` | -14800581 |
| Text phụ | `#475569` | -12102295 |
| Viền | `#CBD5E1` | -3418655 |

## Thẻ hiệu ứng mới (thêm so với các bản trước)

| Thẻ | Số chỗ | Tác dụng |
|---|---|---|
| `backColorGradient` | 20 | Gradient nhẹ cho sidebar/active/title (chiều sâu, hiện đại) |
| `textColorShadow` | 4 | Bóng chữ nhẹ cho active (nổi bật) |
| `textWrap` | 2 | Tự xuống dòng item |
| `textCase Upper` | Category/Period/Tab | Chữ hoa chuẩn |
| `borderColorShadow` | 2 | Bóng viền widget |

## Chi tiết thành phần
- **Sidebar**: nền xám xanh mát `#E8EDF3` (gradient nhẹ) — không vàng, không tối.
- **Item active**: xanh `#2563EB` gradient + chữ trắng + bóng chữ.
- **Widget Title**: xanh `#2563EB` gradient + chữ trắng.
- **Chart palette**: blue, sky, emerald, violet, amber, red (Office2016).
- **Dashboard Tab active**: xanh gradient + chữ trắng.

## Cách dùng
1. Copy `theme_modern_cool.bravotheme` vào thư mục theme Bravo.
2. Chọn theme trong cấu hình giao diện.

## Ghi chú
- Giữ cấu trúc XML file mẫu, thêm các thẻ hiệu ứng hợp lệ.
- Không động SQL.