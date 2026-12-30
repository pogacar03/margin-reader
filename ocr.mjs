import {spawn,spawnSync} from 'node:child_process';
export function ocrLanguages(){try{const r=spawnSync('tesseract',['--list-langs'],{encoding:'utf8',timeout:3000});return r.status===0?r.stdout.split('\n').map(s=>s.trim()).filter(s=>/^[a-z_]{3,12}$/.test(s)&&s!=='osd'):[]}catch{return []}}
export function parseTSV(raw,width,height){const words=[];for(const line of raw.split('\n').slice(1)){const f=line.split('\t');if(f[0]!=='5'||f.length<12)continue;const [x,y,w,h]=f.slice(6,10).map(Number),text=f.slice(11).join('\t').trim();if(text&&[x,y,w,h].every(Number.isFinite)&&w>0&&h>0&&x>=0&&y>=0&&x+w<=width&&y+h<=height)words.push({x:x/width,y:y/height,w:w/width,h:h/height,text,line:f.slice(1,5).join(':')});if(words.length>=18000)break}return {words,text:words.map(w=>w.text).join(' ')}}
export async function recognizePNG(base64,language){
 if(typeof base64!=='string'||base64.length>10_000_000||!/^([A-Za-z0-9+/]+={0,2})$/.test(base64))throw Error('OCR 输入不是有效 PNG');
 const image=Buffer.from(base64,'base64');if(image.length<33||!image.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||image.toString('ascii',12,16)!=='IHDR')throw Error('OCR 仅接受 PNG');
 const width=image.readUInt32BE(16),height=image.readUInt32BE(20);if(!width||!height||width>6000||height>6000||width*height>20_000_000)throw Error('OCR 图像过大');
 const langs=ocrLanguages();if(!langs.length)throw Error('请安装本机 Tesseract OCR');
 const lang=String(language||'eng').split('+');if(!lang.every(l=>langs.includes(l)))throw Error('尚未安装所选 OCR 语言包');
 return new Promise((ok,fail)=>{const child=spawn('tesseract',['stdin','stdout','-l',lang.join('+'),'tsv'],{stdio:['pipe','pipe','pipe'],shell:false});let out='';const timer=setTimeout(()=>{child.kill();fail(Error('OCR 超时'))},45000);child.stdout.on('data',d=>{out+=d;if(out.length>4_000_000){child.kill();fail(Error('OCR 结果过大'))}});child.stderr.on('data',()=>{});child.on('error',e=>{clearTimeout(timer);fail(e)});child.on('close',code=>{clearTimeout(timer);if(code!==0)fail(Error('OCR 识别失败'));else ok(parseTSV(out,width,height))});child.stdin.on('error',()=>{});child.stdin.end(image)});
}
