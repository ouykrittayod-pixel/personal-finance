export function download(blob,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob);a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
export function printTables(sheets){
 document.querySelector('#print')?.remove()
 const paper=document.createElement('article');paper.id='print'
 for(const [name,rows] of sheets){
  const title=document.createElement('h2'),table=document.createElement('table')
  title.textContent=name;paper.append(title,table)
  rows.forEach((r,i)=>{
   const tr=table.insertRow()
   for(const x of r){const td=document.createElement(i?'td':'th');td.textContent=typeof x==='number'?x.toLocaleString('th-TH',{minimumFractionDigits:2}):x;tr.append(td)}
  })
 }
 document.body.append(paper)
 window.addEventListener('afterprint',()=>paper.remove(),{once:true});window.print()
}
// Store UTF-8 XML entries with CRC32 and a ZIP central directory.
function archive(files){
 const u16=n=>[n&255,n>>>8&255],u32=n=>[...u16(n),...u16(n>>>16)],enc=new TextEncoder()
 const data=[],directory=[]
 let offset=0,size=0,count=0
 for(const [name,str] of Object.entries(files)){
  const buf=enc.encode(str),key=enc.encode(name)
  let crc=0xffffffff
  for(const x of buf){crc^=x;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  const common=[20,0,0,0,0,0,0,0,33,0,...u32(~crc),...u32(buf.length),...u32(buf.length),...u16(key.length),0,0]
  const local=Uint8Array.from([80,75,3,4,...common,...key]),dir=Uint8Array.from([80,75,1,2,20,0,...common,...Array(10).fill(0),...u32(offset),...key])
  data.push(local,buf);directory.push(dir);offset+=local.length+buf.length;size+=dir.length;count++
 }
 return new Blob([...data,...directory,Uint8Array.from([80,75,5,6,0,0,0,0,...u16(count),...u16(count),...u32(size),...u32(offset),0,0])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}
const xml=s=>Array.from(String(s??'')).filter(ch=>ch.codePointAt(0)>=32).join('').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function excel(sheets,month){
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',parts='http://schemas.openxmlformats.org/package/2006/relationships',type='application/vnd.openxmlformats-officedocument.spreadsheetml.',files={}
 files['[Content_Types].xml']=`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}styles+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="${type}worksheet+xml"/>`).join('')}</Types>`
 files['_rels/.rels']=`<Relationships xmlns="${parts}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`
 files['xl/workbook.xml']=`<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets>${sheets.map(([t],i)=>`<sheet name="${xml(t)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`
 files['xl/_rels/workbook.xml.rels']=`<Relationships xmlns="${parts}">${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="${rel}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="style" Type="${rel}/styles" Target="styles.xml"/></Relationships>`
 files['xl/styles.xml']=`<styleSheet xmlns="${ns}"><fonts count="2"><font><sz val="11"/><name val="Tahoma"/></font><font><b/><color rgb="FFFFFFFF"/><name val="Tahoma"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF096353"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFill="1" applyFont="1"/><xf xfId="0" numFmtId="4" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
 sheets.forEach(([,rows],i)=>{
 files['xl/worksheets/sheet'+(i+1)+'.xml']=`<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>${rows[0].map((_,j)=>`<col min="${j+1}" max="${j+1}" width="${i===0&&j===0?46:i===1&&(j===2||j===4)?38:23}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r,n)=>`<row r="${n+1}" ht="21" customHeight="1">${r.map(v=>typeof v==='number'?`<c s="2"><v>${v}</v></c>`:`<c t="inlineStr" s="${n?0:1}"><is><t>${xml(v)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`
 })
 download(archive(files),'money-'+month+'.xlsx')
}
