function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function checkAuth(request, env) {
  const serverPin = String(env.ADMIN_PIN || "").trim();
  if (!serverPin) return { ok: false, status: 500, error: "Chưa cài biến ADMIN_PIN trên Cloudflare." };
  const clientPin = String(request.headers.get("x-admin-pin") || "").trim();
  if (!clientPin || clientPin !== serverPin) {
    return { ok: false, status: 401, error: "Sai mã PIN." };
  }
  return { ok: true };
}

export async function onRequestGet({ request, env }) {
  const auth = checkAuth(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);

  const { results } = await env.DB.prepare(
    "SELECT slug, url, clicks, created_at FROM links ORDER BY created_at DESC"
  ).all();
  return json({ links: results || [] });
}

export async function onRequestPost({ request, env }) {
  const isAdmin = checkAuth(request, env).ok;

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Dữ liệu không hợp lệ." }, 400);
  }

  const slug = String(body.slug || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "");
  const url = String(body.url || "").trim();

  if (!slug || ["api", "setup", "admin"].includes(slug)) {
    return json({ error: "Tên link ngắn không hợp lệ." }, 400);
  }
  if (!/^https?:\/\//i.test(url)) {
    return json({ error: "Link gốc phải bắt đầu bằng http:// hoặc https://" }, 400);
  }

  if (isAdmin) {
    await env.DB.prepare(
      `INSERT INTO links (slug, url) VALUES (?, ?)
       ON CONFLICT(slug) DO UPDATE SET url = excluded.url`
    )
      .bind(slug, url)
      .run();
  } else {
    const existing = await env.DB.prepare("SELECT slug FROM links WHERE slug = ?")
      .bind(slug)
      .first();
    if (existing) {
      return json({ error: `Tên /${slug} đã có người dùng, hãy chọn tên khác!` }, 409);
    }
    await env.DB.prepare("INSERT INTO links (slug, url) VALUES (?, ?)")
      .bind(slug, url)
      .run();
  }

  return json({ ok: true, slug, url });
}

export async function onRequestDelete({ request, env }) {
  const auth = checkAuth(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);

  const slug = String(new URL(request.url).searchParams.get("slug") || "")
    .trim()
    .toLowerCase();
  if (!slug) return json({ error: "Thiếu slug cần xóa." }, 400);

  await env.DB.prepare("DELETE FROM links WHERE slug = ?").bind(slug).run();
  return json({ ok: true, slug });
}
