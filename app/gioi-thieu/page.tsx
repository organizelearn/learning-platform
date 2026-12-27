import Link from "next/link";
import { headers } from "next/headers";
import { ArrowRight, BookOpen, FolderOpen, MonitorSmartphone } from "lucide-react";
import { isDemo } from "@/lib/study/access";

export const metadata = { title: "Study Hub · Không gian học tập cá nhân" };

export default async function Overview() {
  const demo = isDemo((await headers()).get("host"));
  return (
    <main className="mx-auto w-[92%] max-w-6xl pb-16">
      <header className="flex h-20 items-center justify-between">
        <div className="flex items-center gap-2 font-display text-2xl font-bold">
          <span className="size-9 bg-[url(/study-mark.svg)] bg-contain" /> Study Hub
        </div>
        <nav aria-label="Trang chung" className="flex items-center gap-5 font-medium text-primary">
          <Link href="/huong-dan">Hướng dẫn</Link>
          <Link href={demo ? "/hoc" : "/dang-nhap"}>{demo ? "Học thử" : "Đăng nhập"}</Link>
        </nav>
      </header>
      <section className="relative isolate overflow-hidden rounded-3xl bg-[#0b534b] px-6 pt-10 pb-56 text-white sm:px-12 lg:py-20">
        <div aria-hidden className="absolute inset-0 -z-10 bg-[url(/study-hills.svg)] bg-[length:auto_15rem] bg-right-bottom bg-no-repeat [mask-image:linear-gradient(to_top,black_11rem,transparent_15rem)] lg:bg-[length:auto_100%] lg:[mask-image:linear-gradient(to_left,black_38%,transparent_62%)]" />
        <div className="lg:max-w-[54%]">
          <h1 className="font-display text-4xl leading-tight font-bold tracking-tight sm:text-5xl">Hôm nay bạn muốn học gì?</h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-[#e2f4ed]">
            Chọn một bài theo thời gian bạn có, luyện ngoại ngữ hoặc đọc lại tài liệu của mình. Theo dõi từng ngày học trên web và Windows.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-5">
            <Link href="/hoc" className="inline-flex items-center gap-3 rounded-xl bg-white px-5 py-3 font-semibold text-[#0b534b]">
              {demo ? "Thử bài học" : "Vào học"} <ArrowRight size={18} />
            </Link>
            <Link href="/hoc#kien-thuc" className="inline-flex items-center gap-2 rounded-xl border border-white/50 bg-[#0b534b]/75 px-4 py-3 font-medium hover:bg-[#083d37]">
              <BookOpen size={18} /> Kho kiến thức
            </Link>
            {!demo && <Link href="/" className="font-medium">Mở thư viện</Link>}
          </div>
        </div>
      </section>
      <div className="mt-6 grid gap-5 md:grid-cols-3">
        {[
          { icon: BookOpen, title: "Luyện theo ngữ cảnh", text: "Đọc bài TOEIC, IELTS hoặc HSK. Xếp lại câu, luyện gõ và ôn những từ bạn thường quên." },
          { icon: FolderOpen, title: "Thư viện cá nhân", text: "Thêm tài liệu bằng tệp, liên kết hoặc mã ISBN. Dùng thẻ và bộ sưu tập để tìm lại khi cần." },
          { icon: MonitorSmartphone, title: "Học trên nhiều thiết bị", text: "Dùng cùng tài khoản trên web và Windows. Tải trước bài học trên máy tin cậy để học khi mất mạng." },
        ].map(({ icon: Icon, title, text }) => (
          <article key={title} className="rounded-2xl border bg-card p-6 shadow-xs">
            <div className="grid size-11 place-items-center rounded-xl bg-accent text-accent-foreground">
              <Icon size={23} />
            </div>
            <h2 className="mt-3 font-display text-xl font-bold">{title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
          </article>
        ))}
      </div>
      {demo && <p className="mt-8 border-t pt-5 text-sm text-muted-foreground">Bản thử chỉ mở phần học với dữ liệu mẫu. Thư viện cá nhân cần máy chủ có đăng nhập.</p>}
    </main>
  );
}
