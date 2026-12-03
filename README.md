# Sổ Tài Sản

Phone-first portfolio app: crypto, Vietnamese stocks, gold and cash in one place. Single-file PWA, data stays on the device (localStorage + IndexedDB), backup/restore to a JSON file.

Live: https://phikiu3-del.github.io/So-tai-san/ (repo actually named So-tai-san, capital S)

## Giá chứng khoán

Workflow `prices` (mỗi ~10 phút) lấy giá CK Việt Nam và CK Mỹ phía máy chủ rồi ghi `market.json` vào nhánh `data`. App đọc file này trước, nguồn trực tiếp chỉ là dự phòng.
