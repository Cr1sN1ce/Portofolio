import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import "../fonts.css";
import "../globals.css";

export const metadata: Metadata = {title:"N1ce Studio · CMS", robots:{index:false, follow:false}};

export default async function AdminLayout({children}: {children:React.ReactNode}) {
  await connection();
  return <html lang="ru"><body><header className="site-header"><div className="container header-inner"><Link className="wordmark" href="/studio">N1ce<span>.</span></Link><Link className="site-button secondary" href="/">Открыть сайт</Link></div></header><main className="container admin-shell">{children}</main></body></html>;
}
