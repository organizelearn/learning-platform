# Study Hub — Design System Reference

> Quy ước giao diện chung cho thư viện (`/`) và khu học (`/hoc`). Mục 18 nói rõ phần nào dùng chung, phần nào riêng.

---

## 1. Triết lý thiết kế (Design Philosophy)

Study Hub là **trung tâm học tập cá nhân**: tài liệu, video, sách, ghi chú, canvas — ở một nơi. Giao diện phục vụ một mục tiêu duy nhất: **giúp người dùng tiếp tục những gì còn dang dở**.

### Nguyên tắc cốt lõi

| # | Nguyên tắc | Giải thích |
|---|-----------|-----------|
| 1 | **Progress là tiêu điểm** | Màu `--progress` (amber) dành **riêng** cho trạng thái đang tiến hành. Không dùng amber cho bất cứ thứ gì khác. |
| 2 | **Mọi thứ khác im lặng** | Nền, text, viền — tất cả tối giản. Chỉ progress được nổi bật. |
| 3 | **Không bao giờ bế tắc** | Empty state phải có icon + tiêu đề + một hành động cụ thể. Không để người dùng đứng trước màn hình trống. |
| 4 | **Tiếp cận rõ ràng** | Focus outline luôn hiển thị (`outline-ring outline-2 outline-offset-2`). Không ẩn focus indicator. |
| 5 | **Mobile-first, không phải mobile-only** | Desktop dùng sidebar; mobile dùng bottom nav. Hai layout, cùng data. |
| 6 | **Vietnamese-aware typography** | Dấu tiếng Việt cần line-height rộng hơn Latin. Scale được định nghĩa sẵn, không tự chọn font-size tùy ý. |
| 7 | **Số không nhảy** | Các số đặt cạnh nhau (tiến độ, count) dùng `.tabular` + `font-mono` để tránh layout shift. |
| 8 | **Reduced motion** | Mọi animation/transition đều tắt khi `prefers-reduced-motion: reduce`. |

---

## 2. Tech Stack

```
Next.js (App Router, RSC)
TypeScript
Tailwind CSS v4   ← @import "tailwindcss"
shadcn/ui         ← style: "radix-nova", cssVariables: true
Lucide React      ← icon library duy nhất
Prisma            ← ORM
Sonner            ← toast notifications
```

**Lưu ý quan trọng:**
- Đây là **Tailwind v4** — cú pháp `@theme inline { }`, `@custom-variant`, `@layer` khác v3.
- shadcn style là `radix-nova`, **không phải** `default` hay `new-york`.
- Không dùng icon library khác ngoài `lucide-react`.

---

## 3. Design Tokens (CSS Custom Properties)

Tất cả tokens được định nghĩa trong `app/globals.css`. **Không hardcode màu** — luôn dùng biến CSS.

### 3.1 Màu sắc — Light Mode

| Token | Giá trị | Mục đích |
|-------|---------|---------|
| `--background` | `#f5f6f8` | Nền trang — cool grey, không phải cream |
| `--foreground` | `#14171c` | Ink — blue-black, không phải pure black |
| `--card` | `#ffffff` | Nền card / surface nổi |
| `--card-foreground` | `#14171c` | Text trên card |
| `--primary` | `#0e6b57` | Pine green — CTA chính, contrast 6.44:1 trên white |
| `--primary-foreground` | `#ffffff` | Text trên primary |
| `--secondary` | `#eaecf0` | Surface thứ cấp |
| `--muted` | `#eef0f3` | Surface muted |
| `--muted-foreground` | `#5b6472` | Text phụ — contrast 5.53:1 trên nền |
| `--accent` | `#e6eeec` | Highlight nhẹ |
| `--accent-foreground` | `#0b5445` | Text trên accent |
| `--destructive` | `#b3261e` | Lỗi, xóa |
| `--border` | `#dde1e7` | Viền |
| `--input` | `#d3d8e0` | Viền input |
| `--ring` | `#0e6b57` | Focus ring |
| `--progress` ⚡ | `#b25e00` | **Màu đặc trưng** — chỉ cho in-progress |
| `--progress-text` | `#9a5200` | Text progress — contrast 5.86:1 trên white |
| `--progress-track` | `#e7e2da` | Rail nền |
| `--success` | `#176b3f` | Thành công |

### 3.2 Màu sắc — Dark Mode (`.dark`)

| Token | Giá trị |
|-------|---------|
| `--background` | `#0f1216` |
| `--foreground` | `#e6e9ed` |
| `--card` | `#171b21` |
| `--primary` | `#4fbfa0` — contrast 7.65:1 |
| `--muted-foreground` | `#98a2b0` — contrast 7.27:1 |
| `--progress` | `#e9a23b` — contrast 7.98:1 |
| `--success` | `#5cc98b` |
| `--sidebar` | `#12161b` |

### 3.3 Sidebar tokens

```css
--sidebar              /* Nền sidebar */
--sidebar-foreground   /* Text trong sidebar */
--sidebar-primary      /* Màu active trong sidebar */
--sidebar-accent       /* Hover/active background */
--sidebar-accent-foreground
--sidebar-border
--sidebar-ring
```

---

## 4. Typography Scale

Dùng **class Tailwind** tương ứng, không tự đặt `font-size` tùy tiện.

| Class Tailwind | Kích thước | Line-height | Dùng cho |
|---------------|-----------|------------|---------|
| `text-utility` | 0.75rem | 1.4 | Badge, count, meta nhỏ |
| `text-meta` | 0.8125rem | 1.5 | Subtitle, mô tả phụ |
| `text-ui` | 0.875rem | 1.6 | **Body UI mặc định** — label, nav, button |
| `text-body` | 1rem | 1.7 | Văn bản đọc thông thường |
| `text-read` | 1.0625rem | 1.75 | Prose, ghi chú (`.prose-note`) |
| `text-title` | 1.25rem | 1.4 | Tiêu đề card, section nhỏ |
| `text-section` | 1.625rem | 1.3 | Tiêu đề section trong trang |
| `text-page` | 2.125rem | 1.2 | `<PageHeader>` — tiêu đề trang |
| `text-greet` | 2.75rem | 1.1 | Lời chào trang Today |

### Font Families

| Class Tailwind | Font | Dùng cho |
|---------------|------|---------|
| `font-display` | Bricolage Grotesque | `h1`, `h2`, `h3`, logo, tiêu đề nổi bật |
| `font-sans` | Be Vietnam Pro | Body mặc định (`html`) |
| `font-mono` | IBM Plex Mono | Code, số tabular |

**Lưu ý**: Cả ba font đều load với subset `vietnamese` để hỗ trợ đầy đủ dấu tiếng Việt.

---

## 5. Border Radius Scale

| Token / Class | Giá trị |
|--------------|---------|
| `--radius-sm` / `rounded-sm` | `0.375rem` (~6px) |
| `--radius-md` / `rounded-md` | `0.5rem` (~8px) |
| `--radius-lg` / `rounded-lg` | `0.625rem` (base = `--radius`) |
| `--radius-xl` / `rounded-xl` | `0.875rem` |
| `--radius-2xl` / `rounded-2xl` | `1.125rem` |

- Card thông thường: `rounded-xl` (không phải `rounded-lg`)
- Sidebar nav item: `rounded-lg`
- Badge/tag: `rounded-full`

---

## 6. Layout & Shell

### 6.1 Cấu trúc tổng thể

```
<html lang="vi">
  <body class="min-h-full flex flex-col">
    <ThemeProvider>
      <TooltipProvider delayDuration={400}>
        <div class="flex min-h-dvh">
          <Sidebar />          ← hidden trên mobile (md:flex)
          <main class="min-w-0 flex-1 pb-[76px] md:pb-0">
            {children}
          </main>
          <BottomNav />        ← hiển thị trên mobile (md:hidden)
        </div>
      </TooltipProvider>
      <Toaster position="bottom-center" />
    </ThemeProvider>
  </body>
</html>
```

### 6.2 Sidebar (Desktop)

- Width cố định: `w-[236px]`
- Background: `bg-sidebar`
- Viền phải: `border-r border-sidebar-border`
- Logo: `font-display text-[15px] font-bold tracking-tight` + icon amber bars
- Nav item: `rounded-lg px-2.5 py-2 text-ui transition-colors`
  - Active: `bg-sidebar-accent font-medium text-sidebar-accent-foreground`
  - Inactive: `text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground`
- Icon size: `size-[17px]`

### 6.3 Bottom Nav (Mobile)

- Fixed bottom, `z-40`, `border-t border-border`, `bg-card/95 backdrop-blur-md`
- Hỗ trợ safe area: `pb-[env(safe-area-inset-bottom)]`
- Grid 5 cột: 2 nav | FAB nổi | 1 nav | overflow sheet
- Min tap target: `min-h-[56px]`
- FAB được nâng lên: `-translate-y-3`
- Icon size: `size-[22px]`

### 6.4 PageShell & PageHeader

```tsx
// Wrapper mọi trang — dùng bắt buộc
<PageShell>   {/* mx-auto w-full max-w-6xl px-5 py-6 md:px-8 md:py-8 */}
  <PageHeader title="Tài liệu" count={42}>
    {/* toolbar actions */}
  </PageHeader>
  {/* ... content */}
</PageShell>
```

- `PageShell`: max-width `6xl`, padding responsive
- `PageHeader`: `h1` với `text-page font-display font-bold`
- Count đặt cạnh title: `tabular text-meta text-muted-foreground`

---

## 7. Components

### 7.1 Danh sách và lưới

`components/shelf.tsx` là màn danh sách của mọi loại mục. Dạng danh sách mở hộp chi tiết nhanh, dạng lưới mở trang riêng.

| Phần | File |
| --- | --- |
| Tìm, sắp xếp, đổi dạng xem | `components/items/list-toolbar.tsx`, `view-toggle.tsx` |
| Thẻ lưới, có `.rail-edge` khi đang dở | `components/items/item-grid.tsx` |
| Ảnh xếp cột | `components/items/images-masonry.tsx` |
| Ảnh bìa, biểu tượng thay thế | `components/items/thumb.tsx` |

- Bo góc thẻ `rounded-xl`, rê chuột `hover:shadow-md`
- Chữ tiến độ luôn dùng `text-progress-text`
- Ảnh riêng đọc qua `/api/files/[id]`, không qua `next/image`

### 7.2 Trang chi tiết

`components/detail/detail-layout.tsx` đặt nội dung bên trái, `detail-sidebar.tsx` bên phải. Dưới `lg` hai phần xếp dọc. Canvas dùng cả màn hình, phần thông tin nằm trong `Sheet`.

- Trang gọi `requireLibrary()` trước, rồi `loadItem()` hoặc `loadCollection()`. Không thấy hoặc đã xóa thì 404
- Mở trang không ghi gì. Đổi trang, xem tiếp hoặc sửa mới ghi
- Lỗi lưu hiện bằng chữ tại chỗ, có `role="alert"`

### 7.3 Tag Badge

```tsx
<span
  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-utility"
  style={{ background: `${tag.color}22`, color: tag.color }}
>
  <span className="size-1.5 rounded-full" style={{ background: tag.color }} />
  {tag.name}
</span>
```

- Background: màu tag + alpha `22` (hex opacity ~13%)
- Text: màu tag nguyên
- Tối đa hiển thị 3 tags, dư thêm `+N` badge muted

### 7.4 Empty State

File: `components/empty-state.tsx`

```tsx
<EmptyState
  icon={SomeLucideIcon}
  title="Chưa có tài liệu nào"
  hint="Thêm tài liệu đầu tiên để bắt đầu học."
  action={<Button>Thêm tài liệu</Button>}
/>
```

- Container: `rounded-xl border border-dashed border-border bg-card/40`
- Padding: `px-6 py-16 text-center`
- Icon: `size-7 text-muted-foreground/70 strokeWidth={1.5}`
- Title: `font-display text-title font-semibold`
- Hint: `text-ui text-muted-foreground`
- **Bắt buộc**: phải có `action` — không để empty state không có action.

### 7.5 Skeleton Loading

```tsx
// Pattern chuẩn cho loading skeleton
<div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
<div className="aspect-video w-full animate-pulse bg-muted" />
```

- Dùng `animate-pulse` + `bg-muted`
- Match shape của content thật (aspect ratio, border radius)
- Chỉ dùng cho trang chỉ đọc, như `/hoc/tai-lieu`. Ở trang có thao tác rồi gọi `router.refresh()`, như thư viện, `<Suspense>` quanh danh sách làm màn hình có lúc vẫn hiện bản cũ
- Đặt trong `<Suspense>` **sau** bước kiểm tra phiên. Không dùng `loading.tsx`: tệp này gửi khung chờ trước, nên trang 404 và chuyển hướng đăng nhập thành trang 200

### 7.6 Phân trang

File: `components/pager.tsx`, phép tính ở `lib/paging.ts`.

- Đặt **ngay sau** danh sách. Sang trang thì cuộn về đầu danh sách đó
- `onPage` cho danh sách đã có sẵn trên máy, `hrefs` cho trang do máy chủ tạo
- Số trang nằm trong địa chỉ, trang 1 không ghi ra. Đổi bộ lọc thì về trang 1
- Ẩn khi chỉ có một trang. Từ 600 px trở xuống còn ‹ Trang x / y ›

### 7.7 Trang đọc dài

Tài liệu gốc và hướng dẫn dùng chung `components/doc.css`: cây thư mục, nội dung, mục lục.

- `Fold` là cột bên trên màn hình rộng, thành nút bấm mở trên màn hình hẹp
- `Toc` tự đọc h1–h3 và đánh dấu phần đang xem. Dưới 3 tiêu đề thì không hiện. Chỉ đặt `anchors` ngoài `/hoc`, vì `/hoc` dùng phần sau dấu # cho màn hình
- Dòng chữ tối đa 78ch, bảng và mã dùng hết bề ngang
- `ToTop` hiện khi đã cuộn quá 1,5 màn hình. Không đặt trong phiên luyện

### 7.8 Trang lỗi

`components/failure.tsx` dùng cho mọi `error.tsx`. Chỉ hiện mã `digest`, không hiện nội dung lỗi.

---

## 8. Progress & Resume Rail

Đây là **signature design** của Study Hub. Màu amber (`--progress`) chỉ xuất hiện trong các context này:

### 8.1 Resume Rail (List Row)

```css
.resume-rail          /* position: relative trên article */
.resume-rail::before  /* track nền 2px, màu --progress-track */
.resume-rail::after   /* fill 2px, màu --progress, height = --rail-fill */
```

```tsx
// Cách dùng trong TSX
<article
  className="resume-rail"
  style={{ "--rail-fill": "45%" } as React.CSSProperties}
>
```

### 8.2 Rail Edge (Grid Card)

```css
.rail-edge::after   /* bottom edge, width = --rail-fill */
```

```tsx
<span
  className="rail-edge absolute inset-0 rounded-xl pointer-events-none z-10"
  style={{ "--rail-fill": "45%" } as React.CSSProperties}
/>
```

### 8.3 Sidebar Logo

```tsx
// Ba thanh amber — biểu tượng progress của app
<span className="h-4 w-[2px] rounded-full bg-progress" />
<span className="h-2.5 w-[2px] rounded-full bg-progress/45" />
<span className="h-1.5 w-[2px] rounded-full bg-progress/25" />
```

### 8.4 Quy tắc màu Progress

| Context | Class/Token |
|---------|------------|
| Rail graphic (không phải text) | `bg-progress` hoặc `text-progress` |
| Text hiển thị % | `text-progress-text` (contrast cao hơn) |
| Track nền | `bg-progress-track` / `--progress-track` |
| Star favorite | `fill-progress text-progress` |
| **KHÔNG DÙNG amber cho** | Thông báo, warning, badge thông thường |

---

## 9. Navigation Structure

Route map (tiếng Việt trong URL):

| Route | Nội dung | Icon |
|-------|---------|------|
| `/` | Trang Today — in-progress items | Home |
| `/tai-lieu` | Tài liệu PDF | FileText |
| `/video` | Video | PlayCircle |
| `/sach` | Sách | BookOpen |
| `/hinh-anh` | Hình ảnh | Image |
| `/bo-suu-tap` | Bộ sưu tập | Layers |
| `/canvas` | Canvas/Board | Workflow |
| `/ghi-chu` | Ghi chú | NotebookPen |
| `/thung-rac` | Thùng rác | Trash2 |
| `/tai-lieu/[id]`, `/sach/[id]`, `/video/[id]`, `/canvas/[id]`, `/bo-suu-tap/[id]` | Trang chi tiết. Ghi chú và ảnh mở ở `/tai-lieu/[id]` | Theo loại |
| `/hoc` | Khu học, xem mục 18 | GraduationCap |
| `/the/:name` | Lọc theo thẻ | Tag |
| `/huong-dan`, `/huong-dan/[slug]` | Hướng dẫn, mở được khi chưa đăng nhập | CircleHelp |
| `/huong-dan/co-gi-moi` | Nhật ký thay đổi, cần đăng nhập | CircleHelp |
| `/hoc/tai-lieu` | Tài liệu gốc theo thư mục | LibraryBig |

---

## 10. Interactions & Animations

### Transitions chuẩn

```css
transition-colors   /* hover màu — dùng cho nav, button */
transition-shadow   /* hover shadow — dùng cho card */
duration-300        /* thumbnail scale */
```

### Easing chuẩn cho progress rail

```css
transition: height/width 240ms cubic-bezier(0.32, 0.72, 0, 1);
```

### Thumbnail hover

```tsx
className="transition-transform duration-300 group-hover:scale-[1.03]"
```

### Reduced Motion

```css
/* Đã có trong globals.css — không cần thêm */
@media (prefers-reduced-motion: reduce) {
  /* tất cả animation/transition = 0.01ms */
}
```

---

## 11. Responsive Breakpoints

Dùng breakpoint Tailwind mặc định:

| Breakpoint | Width | Hành vi |
|-----------|-------|---------|
| (default) | < 768px | Mobile: bottom nav, no sidebar |
| `md` | >= 768px | Desktop: sidebar visible, bottom nav hidden |

**Quy tắc:**
- `hidden md:flex` — ẩn trên mobile, hiện trên desktop
- `md:hidden` — ẩn trên desktop, hiện trên mobile
- Tags trong list row: `hidden items-center gap-1 md:flex`
- PageShell padding: `px-5 py-6 md:px-8 md:py-8`

---

## 12. Dark Mode

- Provider: `next-themes` qua `<ThemeProvider>`
- Class strategy: `.dark` được thêm vào `<html>`
- CSS custom variant: `@custom-variant dark (&:is(.dark *))`
- Toggle: `<ThemeToggle />` ở cuối sidebar và bottom sheet

**Không** dùng `dark:` Tailwind class tùy ý nếu token đã được định nghĩa — sửa giá trị token trong `.dark { }` block thay thế.

---

## 13. Icons

- Thư viện: **Lucide React** (duy nhất)
- Icon size chuẩn:
  - Navigation: `size-[17px]` (sidebar), `size-[22px]` (bottom nav)
  - Inline với text: `size-3` đến `size-4`
  - Placeholder: `size-7` đến `size-8`, `strokeWidth={1.25}` hoặc `1.5`
  - Action button: `size-3.5` đến `size-4`

---

## 14. Accessibility Requirements

1. **Focus**: `:focus-visible` luôn có `outline-ring outline-2 outline-offset-2`
2. **ARIA current**: nav links active dùng `aria-current="page"`
3. **Decorative elements**: dùng `aria-hidden="true"`
4. **Icon buttons**: phải có `title` hoặc `aria-label`
5. **Thumbnail links**: `tabIndex={-1} aria-hidden="true"` — link chính là title
6. **Contrast**: tất cả token màu đều đạt WCAG AA (tỉ lệ được ghi trong comment CSS)
7. **Tap target**: minimum 44px — bottom nav dùng `min-h-[56px]`
8. **Pinch-zoom**: `maximumScale: 5` — không lock zoom

---

## 15. Do & Don't

### DO

```tsx
// Dùng tokens thay vì hardcode màu
<p className="text-muted-foreground" />

// Dùng type scale có sẵn
<h1 className="text-page font-display font-bold" />

// Dùng tabular cho số
<span className="tabular text-progress-text">{percent}%</span>

// Luôn wrap trang trong PageShell + PageHeader
<PageShell>
  <PageHeader title="..." />
</PageShell>

// EmptyState phải có action
<EmptyState icon={FileText} title="..." action={<Button>Thêm</Button>} />
```

### DON'T

```tsx
// KHÔNG hardcode màu
<p style={{ color: "#amber" }} />
<p className="text-amber-600" />  // amber KHÔNG phải progress

// KHÔNG tự chọn font-size tùy tiện
<p style={{ fontSize: "13px" }} />  // dùng text-meta thay thế

// KHÔNG dùng icon library khác
import { Icon } from "@heroicons/react"  // chỉ dùng lucide-react

// KHÔNG để progress color dùng sai mục đích
<Badge className="bg-progress">Mới</Badge>  // sai — amber chỉ cho in-progress
```

---

## 16. File Structure (UI-related)

```
app/
├── globals.css              ← Design tokens, @theme, base styles
├── layout.tsx               ← Font loading, ThemeProvider, Toaster
└── (app)/
    ├── layout.tsx           ← AppLayout: Sidebar + main + BottomNav
    └── [route]/page.tsx     ← PageShell > PageHeader > content

components/
├── shell/
│   ├── sidebar.tsx          ← Desktop nav
│   ├── bottom-nav.tsx       ← Mobile nav
│   └── theme-toggle.tsx     ← Light/dark toggle
├── items/                   ← Thanh công cụ, lưới, ảnh xếp cột
├── detail/                  ← Trang chi tiết, trình đọc PDF, canvas
├── trash/purge-all-button.tsx ← Dọn thùng rác, xác nhận hai bước
├── quick-add.tsx            ← Hộp thêm mục, bản `compact` là nút nổi trên mobile
├── shelf.tsx                ← Màn danh sách
├── ui/                      ← shadcn components (đừng sửa trực tiếp)
│   ├── button.tsx
│   ├── card.tsx
│   ├── badge.tsx
│   └── ...
├── page-header.tsx          ← PageHeader + PageShell
├── empty-state.tsx          ← EmptyState component
└── theme-provider.tsx       ← next-themes wrapper
```

---

## 17. Toaster / Notifications

```tsx
import { toast } from "sonner";

toast.success("Đã thêm thành công");
toast.error("Có lỗi xảy ra");
toast.loading("Đang xử lý...");
```

- Position: `bottom-center`
- Style: `font-sans text-ui` (đã cấu hình trong root layout)

---

## 18. Khu học `/hoc`

Hai khu dùng chung token trong `app/globals.css`, kể cả chế độ tối. Khu học có lớp CSS riêng vì chạy như một ứng dụng một trang và phải mở được khi mất mạng.

| Quy ước ở trên | Trong `/hoc` |
| --- | --- |
| `PageShell`, `max-w-6xl` | `.sh main`, rộng 94% và tối đa 1440 px |
| Sidebar và bottom nav | `.sh-bar`, thanh trên cùng |
| `Button` | `.sh button`, `.sh-choicebar button` |
| Hàng trong danh sách | `.sh-list .sh-row` |
| Focus `outline-ring` 2 px | `outline: 3px solid var(--primary)` |
| Cỡ chữ `text-ui` | `.sh` đặt 14 px, giãn dòng 1.6 |

- Kiểu của khu học nằm ở `app/hoc/study.css` và `app/hoc/workspace.css`, luôn có tiền tố `.sh`. Không đưa lớp `.sh` ra thư viện
- Không thay lớp `.sh` bằng component `ui/` khi chỉ muốn đồng bộ hình thức, vì kiểm thử và gói mất mạng dựa vào các lớp này
- Chuyển qua lại bằng liên kết **Tài liệu máy chủ** trên thanh của `/hoc` (chỉ hiện khi thư viện cũ còn tài liệu) và **Học tập** trong menu thư viện
- `desktop/page.css` giữ bản sao token màu của `app/globals.css` vì trang này mở không cần build. Sửa token thì sửa cả hai
- Màu cam vẫn chỉ dành cho việc đang dở

**Luồng và vị trí**

- Mỗi màn hình có một nút `.sh-primary` cho việc nên làm tiếp. Việc khác dùng nút viền, `.sh-link` hoặc `<details>`
- Chỗ đang đứng nằm trong địa chỉ (`app/hoc/route-state.ts`): màn hình, chủ đề, bộ lọc, trang, `run=1` khi đang luyện. Từ khóa tìm kiếm chỉ nằm trong `history.state`, không đưa vào địa chỉ
- Phiên hôm nay nằm trong `sessionStorage` (`app/hoc/session-store.ts`), chỉ gồm mã, không có nội dung bài. Đăng xuất hoặc khóa máy phải xóa
- Nút quay lại dùng `back()` trong `study.tsx`. Không tự gọi `navigate()` để quay lại vì sẽ tạo vòng lặp với Back của trình duyệt
- Phiên luyện gắn `data-focus` để ẩn menu, hàng tab và chân trang. Đã gắn thì phải có nút thoát nhìn thấy được. Màn tổng kết không gắn, vì lúc đó phiên đã xong
- Tên gọi: **Kho bài học** là danh sách bài để học, **Kho kiến thức** là cây tài liệu gốc

*Cập nhật 28/12/2026.*
