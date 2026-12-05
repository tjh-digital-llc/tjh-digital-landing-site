import test from "node:test";
import assert from "node:assert/strict";
import {handle} from "../netlify/functions/inquiry.mjs";

const base = "http://127.0.0.1";
const fields = {name:"Example Person", email:"example@example.com", company:"Example",
  service:"Agentic AI Engineering", budget:"Under $2,000", model:"AI Architecture Advisory",
  message:"Review a document workflow."};

function post(changes = {}, headers = {}) {
  return new Request(base+"/api/inquiry", {method:"POST", headers:{accept:"application/json",...headers},
    body:new URLSearchParams({...fields,...changes})});
}
test("accepts a validated inquiry and records only allowed campaign fields", async () => {
  const response = await handle(post({utm_source:"linkedin", utm_term:"person@example.com", extra:"drop", conversion:"spoof"}), async body => {
    assert.equal(body.get("utm_source"),"linkedin");
    assert.equal(body.get("form-name"),"contact");
    assert.equal(body.get("conversion"),"consulting_inquiry");
    assert.equal(body.has("utm_term"),false);
    assert.equal(body.has("extra"),false);
    return true;
  });
  assert.equal(response.status,200);
});
for (const [field,value] of Object.entries({email:"bad",company:" ", name:"", website:"file:///tmp", model:"unlisted", budget:"unlisted", service:"unlisted", message:"short"})) {
  test("rejects invalid "+field, async () => {
    assert.equal((await handle(post({[field]:value}),assert.fail)).status,422);
  });
}
test("drops honeypot submissions without creating a lead",async()=>assert.equal((await handle(post({"bot-field":"bot"}),assert.fail)).status,200));
test("rejects cross-origin posts",async()=>assert.equal((await handle(post({}, {origin:"https://example.org"}),assert.fail)).status,403));
test("rejects oversized payload",async()=>assert.equal((await handle(post({message:"x".repeat(35000)}),assert.fail)).status,413));
test("handles storage failure without success confirmation",async()=>assert.equal((await handle(post(),async()=>false)).status,503));
test("supports native submission without JavaScript",async()=>{
  const res=await handle(post({}, {accept:"text/html"}),async()=>true);
  assert.equal(res.status,303);
  assert.equal(res.headers.get("location"),"/thank-you.html");
});

test("production handler forwards encoded data to the configured forms endpoint",async()=>{
  const {default:inquiry}=await import("../netlify/functions/inquiry.mjs");
  const {createServer}=await import("node:http");
  let submitted;
  const server=createServer(async(req,res)=>{
    let raw="";
    for await (const chunk of req) raw+=chunk;
    submitted=new URLSearchParams(raw);
    res.writeHead(303,{location:"/thank-you.html"});res.end();
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const prior=process.env.DEPLOY_URL;
  process.env.DEPLOY_URL=base+":"+server.address().port;
  try {
    assert.equal((await inquiry(post(),{})).status,200);
    assert.equal(submitted.get("email"),fields.email);
    assert.equal(submitted.get("form-name"),"contact");
    assert.equal(submitted.get("conversion"),"consulting_inquiry");
  } finally {
    if(prior===undefined)delete process.env.DEPLOY_URL;else process.env.DEPLOY_URL=prior;
    await new Promise(resolve=>server.close(resolve));
  }
});
