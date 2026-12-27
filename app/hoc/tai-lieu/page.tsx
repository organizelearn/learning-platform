import { requireSession } from "@/lib/auth-guard";
import { getDbUnfiltered } from "@/lib/db";
import { BookOpen, ChevronLeft, ChevronRight, Search } from "lucide-react";
import Reader from "./reader";
import "./library.css";

export const metadata = {title:"Tài liệu gốc · Study Hub",robots:{index:false,follow:false}};
const perPage=30;
type Params=Record<string,string|string[]|undefined>;
function value(input:Params[string]) {return typeof input==="string" ? input : ""}
type Doc={title:string;category:string;path:string;body:string};

export default async function Library({searchParams}:{searchParams:Promise<Params>}) {
  await requireSession();
  const params=await searchParams;
  const file=value(params.file).slice(0,1200);
  const q=value(params.q).trim().slice(0,160);
  const group=value(params.group).slice(0,100);
  const page=Math.max(1,Math.min(10000,Math.trunc(Number(value(params.page))||1)));
  const link=(n:number,path="")=>{
    const p = new URLSearchParams({group,q,page:String(n)});
    if(path) p.set("file",path);
    return "/hoc/tai-lieu?"+p;
  };
  const db=getDbUnfiltered();
  const [ready]=await db.$queryRaw<{available:boolean}[]>`SELECT to_regclass('study_kb.documents') IS NOT NULL AS available`;
  const back=<a href="/hoc#kien-thuc"><ChevronLeft size={17}/> Kho bài học</a>;
  if (!ready.available) return <main className="kb">{back}<p>Chưa có tài liệu được công bố.</p></main>;
  if(file) {
    const [doc]=await db.$queryRaw<Doc[]>`SELECT path,category,title,body FROM study_kb.documents WHERE path=${file}`;
    return <main className="kb">
      <nav><a href={link(page)}><ChevronLeft size={17}/> Kết quả tra cứu</a>{back}</nav>
      {doc ? <>
        <p className="kb-path">{doc.category} · {file}</p>
        <article><Reader path={file} text={doc.body} /></article>
      </> : <p>Tài liệu này chưa có trong kho. Hãy tìm lại theo tên.</p>}
    </main>;
  }
  const groups=await db.$queryRaw<{category:string;n:number}[]>`SELECT category,count(*)::int AS n
    FROM study_kb.documents GROUP BY category ORDER BY category`;
  const results=await db.$queryRaw<(Omit<Doc,"body">&{total:number})[]>`
    SELECT path,title,category,count(*) over()::int AS total FROM study_kb.documents
    WHERE (${group}='' OR category=${group}) AND strpos(lower(title || ' ' || path),lower(${q}))>0
    ORDER BY CASE WHEN path='README.md' THEN 0 WHEN path='catalog.md' THEN 1
       WHEN path LIKE '%/README.md' THEN 2 ELSE 3 END,path
    LIMIT ${perPage} OFFSET ${(page-1)*perPage}`;
  const count=results[0]?.total??0;
  const pages=Math.ceil(count/perPage);
  return <main className="kb">
    <nav>{back}</nav>
    <h1>Tài liệu gốc</h1>
    <form action="/hoc/tai-lieu">
      <input aria-label="Tìm tài liệu" name="q" placeholder="Tìm theo tiêu đề hoặc đường dẫn" maxLength={160} defaultValue={q}/>
      <select aria-label="Nhóm tài liệu" name="group" defaultValue={group}>
        <option value="">Tất cả ({groups.reduce((n,g)=>n+g.n,0)})</option>
        {groups.map(g=><option key={g.category} value={g.category}>{g.category} ({g.n})</option>)}
      </select>
      <button><Search size={17}/> Tìm</button>
    </form>
    <nav><span>{count.toLocaleString("vi-VN")} tài liệu {count>0 && "· Trang "+page+" / "+pages}</span>
      {(q||group||page>1) && <a href="/hoc/tai-lieu">Xóa bộ lọc</a>}</nav>
    {count===0 && <p>Không tìm thấy tài liệu. Thử từ khóa khác hoặc chọn tất cả nhóm.</p>}
    <ul className="kb-list">
      {results.map(doc=><li key={doc.path}><a href={link(page,doc.path)}>
        <BookOpen size={19}/><span><strong>{doc.title}</strong>
        <small>{doc.category} · {doc.path}</small></span><ChevronRight size={18}/>
      </a></li>)}
    </ul>
    <nav>
      {page>1 && <a href={link(page-1)}><ChevronLeft size={16}/> Trang trước</a>}
      {page<pages && <a href={link(page+1)}>Trang sau <ChevronRight size={16}/></a>}
    </nav>
  </main>;
}
