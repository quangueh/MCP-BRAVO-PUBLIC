# THEME ZEN SOFT — theme_zen_soft.bravotheme (sáng vừa phải, dịu mắt, thoáng)

File: `theme_zen_soft.bravotheme`

## Mục tiêu
Tổng hợp nâng cấp toàn diện: màu sắc **sáng vừa phải — dịu nhẹ, dịu mắt**, khung chữ mềm,
phân cấp chữ rõ ràng, không tối đen, không trắng loá, không màu chói. Định hướng "Zen Soft":
sidebar **slate trung bình** (không quá tối, không quá sáng) + workspace **xám xanh dịu** cho đôi mắt thoải mái.

## Bảng màu chính

| Vai trò | Hex | ARGB |
|---|---|---|
| Nền app | `#EDF0F5` | -1183499 |
| Sidebar | `#33455C` | -13417124 |
| Sidebar gradient | `#3E5169` | -12693143 |
| Sidebar text | `#D9E4EE` | -2497298 |
| Category text | `#AFC2D6` | -5258538 |
| Group text | `#C0D0E2` | -4140830 |
| Separator sidebar | `#5A6E84` | -10850684 |
| Text chính | `#2E3A46` | -13747642 |
| Text phụ | `#5C6B7C` | -10720388 |
| Widget | `#FFFFFF` | -1 |
| Widget Title nền | `#E6ECF3` | -1643277 |
| Viền workspace | `#C9D4E0` | -3549984 |
| Accent | `#4A90D9` | -11890471 |
| Accent hover | `#5FA3E3` | -10509341 |
| Accent focus | `#3A7BC0` | -12944448 |
| Hover sidebar | `#3C4F66` | -12824730 |
| Focus light | `#E7F0F9` | -1576711 |
| Highlight | `#FFF4D6` | -2858 |

## Điểm nâng cấp

### Màu sắc (sáng vừa phải, dịu mắt)
- **Sidebar slate trung bình** `#33455C` gradient nhẹ — cân bằng giữa tối và sáng, không chói, không tối thui; logo BRAVO nổi rõ.
- **Workspace xám xanh dịu** `#EDF0F5` — không trắng loá, giảm mỏi mắt, cảm giác thoáng và êm.
- **Chữ chính đậm vừa** `#2E3A46`, **chữ phụ** `#5C6B7C` — tương phản rõ nhưng không gắt.
- **Accent xanh dịu** `#4A90D9` — điểm nhấn chuyên nghiệp, dễ chịu.
- **Chart palette cân bằng**: teal, sky, blue, violet, emerald, amber, rose, orange, lilac, slate — đủ sắc phân biệt series nhưng không chói.

### Khung chữ & viền (mềm mại)
- **Widget rounded 10**, sidebar items rounded 8 — góc bo mềm, hiện đại.
- **Viền workspace** `#C9D4E0` + **bóng viền** `#B5C2D0` — khung chữ nhẹ nhàng có chiều sâu, không vạch đen thô.
- **Gradient mềm** đồng bộ ở sidebar, active item, widget title, tab active — chiều sâu tinh tế.
- **Padding rộng hơn** (contentMargin/Padding) — không khí thở, chữ không bị bí khung.

### Cỡ chữ & phân cấp (đẹp chữ)
| Thành phần | fontStyle | nFontScale |
|---|---|---|
| Category | Bold | **1.08** |
| Group | Bold | 0.96 |
| Item | Regular → Bold (active) | 1.0 |
| Widget Title | Bold | **1.15** |
| Widget Subtitle | Regular | 0.85 |
| ColumnHeader | Bold | 1.02 |
| Period | Bold | 1.0 |
| TabStrip | Bold | 1.06 |
| Chart Label/Axis/Legend | — | 0.85 |

### Trạng thái tương tác
- **Active**: xanh accent gradient + chữ trắng + bóng chữ nhẹ → nổi bật, rõ mục đang chọn.
- **Hover**: slate sáng hơn vừa đủ + gradient nhẹ → không giật, không lệch màu.
- **Focus**: viền accent + nền `#3A7BC0` → dễ nhận biết mục đang thao tác bàn phím.

## Cách dùng
1. Copy `theme_zen_soft.bravotheme` vào thư mục theme của BRAVO.
2. Chọn theme trong cấu hình giao diện.
3. Nếu môi trường BRAVO cũ không nhận `backColorGradient`, dùng `theme_deep_soft_typography.bravotheme` làm bản an toàn.

## Ghi chú
- File chỉ là XML theme — không động SQL, không cần đồng bộ database.
- Các theme cũ được giữ nguyên để quay lại bất cứ lúc nào.