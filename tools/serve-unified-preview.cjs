/* Local offline preview: intentionally no authentication or real backend. */
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const allowedNames = new Set([
  "assets/biomed-hero.svg", "index.html", "science-preview.html", "lab3d.html", "hospital3d.html", "signal-transients-lab.html", "sampling-twins-lab.html", "quantizer-range-lab.html", "prosthetics-factory.html", "prosthetics-joint-lab.html", "project-policies.html",
  "style.css", "responsive.css", "manifest.json", "data.json", "seed.json",
  "vendor/three/three.module.min.js", "vendor/three/LICENSE.txt",
  "icon-32.png", "icon-64.png", "icon-192.png", "icon-512.png"
]);
const mime = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".txt": "text/plain; charset=utf-8"
};
const csp = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "font-src 'self' data:", "connect-src 'self'",
  "worker-src 'none'", "object-src 'none'", "frame-src 'none'", "base-uri 'none'",
  "form-action 'none'", "frame-ancestors 'none'"
].join("; ");
function sanitizeConfig(source) {
  // Require both known declarations or fail closed. Never serve the original endpoints.
  for (const name of ["SUPABASE_URL", "SUPABASE_ANON_KEY", "OWNER_EMAIL"]) {
    const pattern = new RegExp("^const " + name + "\\s*=.*$", "gm");
    if ((source.match(pattern) || []).length !== 1) throw Error("Preview configuration did not match.");
    source = source.replace(pattern, "const " + name + ' = "";');
  }
  return source;
}
function banner(html) {
  const label = '<div id="offlineUnifiedNotice" role="note" dir="rtl" style="background:#102b4c;color:#fff;padding:12px;text-align:center;font-family:system-ui">BIOMEDAPP • معاينة محلية غير إنتاجية • لا تدخل بيانات حقيقية. تسجيل الدخول وقاعدة البيانات غير متصلَين.</div>';
  return html.replace(/<body\b[^>]*>/i, match => match + label)
    .replace(/<script\b[^>]*src=["']https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2["'][^>]*><\/script>/gi, "");
}

const configuredPort = process.env.BIOMED_PREVIEW_PORT ?? "0";
if (!/^\d{1,5}$/.test(configuredPort) || Number(configuredPort) > 65535) {
  console.error("Invalid BIOMED_PREVIEW_PORT.");
  process.exit(1);
}
const s = http.createServer(async (req,res) => {
  res.setHeader("Content-Security-Policy",csp);
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Cache-Control","no-store");
  try {
    const port=s.address().port;
    if (!["127.0.0.1:"+port, "localhost:"+port].includes(req.headers.host)) {
      return res.writeHead(403).end("Loopback preview only.");
    }
    if (!["GET","HEAD"].includes(req.method)) return res.writeHead(405).end("Read-only preview.");
    const url=new URL(req.url,"http://127.0.0.1:"+port);
    if (url.origin!=="http://127.0.0.1:"+port) return res.writeHead(403).end();
    const relative=url.pathname==="/"?"index.html":decodeURIComponent(url.pathname.slice(1));
    if (!allowedNames.has(relative) && !/^(?:js\/[a-z0-9-]+\.js|css\/[a-z0-9-]+\.css)$/.test(relative)) {
      return res.writeHead(404).end("Not part of the preview.");
    }
    const real=await fs.realpath(path.join(root,relative));
    if (!real.startsWith(root+path.sep)) return res.writeHead(403).end();
    let content=await fs.readFile(real);
    if (relative==="js/config.js") content=sanitizeConfig(content.toString("utf8"));
    if (relative==="index.html") content=banner(content.toString("utf8"));
    res.setHeader("Content-Type",mime[path.extname(relative)]||"application/octet-stream");
    res.writeHead(200).end(req.method==="HEAD"?undefined:content);
  } catch(error) {
    res.writeHead(error?.code==="ENOENT"?404:500).end("Preview resource unavailable.");
  }
});
s.on("error",error=>{console.error("Preview failed: "+error.code);process.exitCode=1;});
s.listen(Number(configuredPort),"127.0.0.1",()=>{
  console.log("BIOMEDAPP offline preview: http://127.0.0.1:"+s.address().port+"/");
});
