import {execFileSync} from 'node:child_process'
import {copyFileSync,mkdtempSync,mkdirSync,readdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const tmp=mkdtempSync(join(tmpdir(),'money-ocr-'))
const dst='dist/money/ocr5'
try{
 execFileSync('npm',['install','--prefix',tmp,'--ignore-scripts','--no-audit','--no-fund','tesseract.js@5.1.1','@tesseract.js-data/tha@1.0.0','@tesseract.js-data/eng@1.0.0'],{stdio:'inherit'})
 mkdirSync(dst,{recursive:true})
 const modules=join(tmp,'node_modules')
 for(const file of ['tesseract.min.js','worker.min.js'])copyFileSync(join(modules,'tesseract.js/dist',file),join(dst,file))
 const core='tesseract-core-lstm.wasm.js'
 copyFileSync(join(modules,'tesseract.js-core',core),join(dst,core))
 for(const lang of ['tha','eng']){
  const root=join(modules,'@tesseract.js-data',lang),name=lang+'.traineddata.gz'
  const candidates=readdirSync(root,{recursive:true}).filter(x=>x.endsWith(name))
  copyFileSync(join(root,candidates.find(x=>x.includes('best_int'))||candidates[0]),join(dst,name))
 }
}finally{rmSync(tmp,{recursive:true,force:true})}
