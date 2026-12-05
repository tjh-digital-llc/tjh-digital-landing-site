// Local review server. Valid submissions use an in-memory sink and never contact Netlify.
import http from "node:http";
import {readFile,stat} from "node:fs/promises";
import {extname,resolve,sep} from "node:path";
import {handle} from "../netlify/functions/inquiry.mjs";

const root=resolve("dist");
const types={".html":"text/html",".css":"text/css",".js":"text/javascript",".jpg":"image/jpeg",".webp":"image/webp",".svg":"image/svg+xml",".xml":"application/xml",".ttf":"font/ttf",".woff2":"font/woff2"};
http.createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,"http://127.0.0.1:"+(process.env.PORT||8080));
    if (url.pathname==="/api/inquiry") {
      const bytes=[];
      for await (const chunk of req) bytes.push(chunk);
      const body=Buffer.concat(bytes);
      const headers=new Headers();
      for(let i=0;i<req.rawHeaders.length;i+=2) headers.append(req.rawHeaders[i],req.rawHeaders[i+1]);
      const request=new Request(url,{method:req.method,headers,body:body.length?body:undefined});
      const response=await handle(request,async()=>true);
      res.writeHead(response.status,Object.fromEntries(response.headers));
      res.end(await response.text());return;
    }
    let file=resolve(root,"."+decodeURIComponent(url.pathname));
    if(file!==root&&!file.startsWith(root+sep)) throw Error();
    if((await stat(file)).isDirectory()) file=resolve(file,"index.html");
    const bytes=await readFile(file);
    res.writeHead(200,{"content-type":types[extname(file)]||"text/plain"});res.end(bytes);
  } catch {res.writeHead(404);res.end("Not found");}
}).listen(Number(process.env.PORT||8080),"127.0.0.1");
