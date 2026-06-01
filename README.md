# Developer Knowledge Base (Docusaurus)

Trang tài liệu Docusaurus được tạo từ bản export Notion ở thư mục
`../Developer knowledge base/`.

## Chạy local

```bash
npm install      # chỉ cần lần đầu
npm start        # dev server tại http://localhost:3000
npm run build    # build tĩnh vào ./build
npm run serve    # xem thử bản build
```

## Cập nhật nội dung

Nội dung trong `docs/` được **sinh tự động** từ bản export Notion bằng script
`convert-notion.js`. Nếu bạn sửa/thêm file `.md` trong `../Developer knowledge base/`
(ví dụ export lại từ Notion), chạy:

```bash
node convert-notion.js
```

Script sẽ:

- Bỏ phần hash của Notion trong tên file, tạo slug sạch (bỏ dấu tiếng Việt).
- Dựng lại cây thư mục (trang có trang con → folder + `index.md` + `_category_.json`).
- Viết lại toàn bộ link nội bộ `.md` thành đường dẫn tương đối hợp lệ.
- Thêm frontmatter `sidebar_position` / `sidebar_label`.

> Lưu ý: chạy lại `node convert-notion.js` sẽ **ghi đè toàn bộ `docs/`**.
> Đừng sửa trực tiếp trong `docs/` nếu vẫn muốn dùng script — hãy sửa ở bản
> export gốc.

## Cấu hình

- `docusaurus.config.js` — docs phục vụ tại root (`routeBasePath: '/'`), không có
  blog, locale `vi`, `markdown.format: 'detect'` để `.md` được parse như
  CommonMark (cho phép ký tự `<`, `{` trong nội dung).
- `sidebars.js` — sidebar tự sinh từ cây thư mục `docs/`.
