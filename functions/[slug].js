export async function onRequestGet(context) {
  const slug = String(context.params.slug || "").trim().toLowerCase();

  if (!slug || slug.includes(".")) {
    return context.next();
  }

  const row = await context.env.DB.prepare(
    "SELECT url FROM links WHERE slug = ?"
  )
    .bind(slug)
    .first();

  if (row && row.url) {
    context.waitUntil(
      context.env.DB.prepare("UPDATE links SET clicks = clicks + 1 WHERE slug = ?")
        .bind(slug)
        .run()
    );
    return Response.redirect(row.url, 302);
  }

  return new Response(
    `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Không tìm thấy link</title>
    <style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#070b12;color:#e2e8f0;font-family:system-ui,sans-serif;text-align:center;padding:24px}
    .box{background:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:32px;max-width:420px}
    a{display:inline-block;margin-top:16px;padding:10px 20px;border-radius:10px;background:#14b8a6;color:#042f2e;font-weight:700;text-decoration:none}</style></head>
    <body><div class="box"><h2>🔍 Không tìm thấy /${slug}</h2><p>Link rút gọn này không tồn tại hoặc đã bị xóa.</p><a href="/">Về trang tạo link</a></div></body></html>`,
    { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}
