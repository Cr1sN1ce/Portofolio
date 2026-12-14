"use client";

import Link from "next/link";
import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table";

type Row = {id:string; title:string; slug:string; publication_status:string; position:number; featured:boolean};
const features = tableFeatures({});
const helper = createColumnHelper<typeof features,Row>();
const columns = helper.columns([
  helper.accessor("title",{header:"Проект",cell:info => <Link href={`/studio/projects/${info.row.original.id}`}>{info.getValue()}</Link>}),
  helper.accessor("slug",{header:"Адрес"}),
  helper.accessor("publication_status",{header:"Публикация",cell:info => info.getValue() === "published" ? "Опубликован" : "Черновик"}),
  helper.accessor("position",{header:"Порядок"}),
  helper.accessor("featured",{header:"Избранный",cell:info => info.getValue() ? "Да" : "-"}),
]);

export function ProjectTable({data}: {data:Row[]}) {
  const table = useTable({data,columns,features});
  return <div className="table-scroll"><table className="admin-table">
    <thead>{table.getHeaderGroups().map(group => <tr key={group.id}>{group.headers.map(header => <th scope="col" key={header.id}><table.FlexRender header={header} /></th>)}</tr>)}</thead>
    <tbody>{table.getRowModel().rows.map(row => <tr key={row.id}>{row.getAllCells().map(cell => <td key={cell.id}><table.FlexRender cell={cell} /></td>)}</tr>)}</tbody>
  </table></div>;
}
