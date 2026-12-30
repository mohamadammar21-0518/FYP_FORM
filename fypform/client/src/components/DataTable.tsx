import {Children,cloneElement,isValidElement,useState,type ReactNode,type ReactElement,type TableHTMLAttributes} from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
type Element=ReactElement<{children?:ReactNode}>;
function text(node:ReactNode):string {
 return Children.toArray(node).map(child=>typeof child==='string'||typeof child==='number'?String(child):isValidElement(child)?text((child as Element).props.children):'').join(' ').replace(/\s+/g,' ').trim();
}
export default function DataTable({children,...props}:TableHTMLAttributes<HTMLTableElement>){
 const [query,setQuery]=useState(''),[page,setPage]=useState(0),[size,setSize]=useState(10),[sort,setSort]=useState<{column:number;descending:boolean}|null>(null);
 const parts=Children.toArray(children);
 const head=parts.find(p=>isValidElement(p)&&p.type==='thead') as Element|undefined;
 const body=parts.find(p=>isValidElement(p)&&p.type==='tbody') as Element|undefined;
 const headers=head?Children.toArray((Children.toArray(head.props.children)[0] as Element)?.props?.children):[];
 const rows=body?Children.toArray(body.props.children).filter(isValidElement) as Element[]:[];
 const filtered=rows.filter(r=>text(r.props.children).toLowerCase().includes(query.trim().toLowerCase()));
 if(sort)filtered.sort((a,b)=>{
 const cellsA=Children.toArray(a.props.children),cellsB=Children.toArray(b.props.children);
 const result=text(cellsA[sort.column]).localeCompare(text(cellsB[sort.column]),undefined,{numeric:true,sensitivity:'base'});return sort.descending?-result:result;
 });
 const totalPages=Math.max(1,Math.ceil(filtered.length/size)),current=Math.min(page,totalPages-1);
 const visibleRows=filtered.slice(current*size,(current+1)*size).map(row=>{
  if(!isValidElement(row)||row.type!=='tr')return row;
  const cells=Children.toArray((row as Element).props.children);
  return cloneElement(row as ReactElement,{},cells.map((cell,index)=>{
   if(!isValidElement(cell)||cell.type!=='td')return cell;
   const header=headers[index];
   const label=isValidElement(header)?text((header as Element).props.children):text(header);
   return cloneElement(cell as ReactElement<Record<string, unknown>>,{'data-label':label});
  }));
 });
 return <div className="data-table"><div className="data-table-tools"><label>Search table<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}} placeholder="Search visible records…"/></label><label>Rows per page<select value={size} onChange={e=>{setSize(Number(e.target.value));setPage(0);}}>{[10,25,50].map(n=><option key={n}>{n}</option>)}</select></label><span role="status">{filtered.length} matching records</span></div><span className="data-table-scroll-hint" aria-hidden="true">Swipe to explore columns</span><div className="data-table-scroll" tabIndex={0} role="region" aria-label="Scrollable data table"><table {...props}>
 {parts.filter(p=>isValidElement(p)&&p.type!=='thead'&&p.type!=='tbody')}
 {head&&<thead><tr>{headers.map((h,i)=><th key={i} scope="col" aria-sort={sort?.column===i?(sort.descending?'descending':'ascending'):'none'}><button type="button" onClick={()=>{setSort({column:i,descending:sort?.column===i?!sort.descending:false});setPage(0);}}>{isValidElement(h)?(h as Element).props.children:h}{sort?.column===i ? (sort.descending ? <ArrowDown size={14} aria-hidden="true" /> : <ArrowUp size={14} aria-hidden="true" />) : <ChevronsUpDown size={14} aria-hidden="true" />}</button></th>)}</tr></thead>}
 <tbody>{visibleRows}</tbody></table></div>{!filtered.length&&<p className="data-table-empty">No records match this search.</p>}<footer><span>{filtered.length?current*size+1:0}–{Math.min((current+1)*size,filtered.length)} of {filtered.length}</span><div><button type="button" disabled={current===0} onClick={()=>setPage(current-1)}><ChevronLeft size={15} aria-hidden="true" /> Previous</button><span>Page {current+1} of {totalPages}</span><button type="button" disabled={current+1>=totalPages} onClick={()=>setPage(current+1)}>Next <ChevronRight size={15} aria-hidden="true" /></button></div></footer></div>;
}
