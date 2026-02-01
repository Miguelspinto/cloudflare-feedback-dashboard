// worker.js
// Bindings expected:
// - D1 database: DB  (env.DB)
// - Workers AI:  Ai  (env.Ai)

function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

function notFound() {
  return json({ error: "Not found" }, 404);
}

function htmlPage() {
  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Feedback Dashboard (Mock Data)</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif; margin: 24px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
    button { padding: 10px; margin: 6px 0; width: 100%; cursor: pointer; }
    .card { border: 1px solid #ddd; border-radius: 10px; padding: 14px; }
    .muted { color: #666; font-size: 13px; }
    .list-item { border-top: 1px solid #eee; padding: 10px 0; cursor: pointer; }
    .pill { display: inline-block; padding: 2px 8px; border: 1px solid #ddd; border-radius: 999px; font-size: 12px; margin-right: 6px; }
    pre { white-space: pre-wrap; word-wrap: break-word; background: #fafafa; border: 1px solid #eee; border-radius: 8px; padding: 10px; }
    .insights { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .kpi { border: 1px solid #eee; border-radius: 10px; padding: 12px; }
    .kpi h3 { margin: 0 0 6px 0; font-size: 14px; }
    .big { font-size: 26px; font-weight: 700; }
    .twoCol { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  </style>
</head>
<body>
  <h1>Feedback Dashboard</h1>
  <p class="muted">Read-only dashboard using mock data stored in D1 and analyzed with Workers AI (urgency + priority).</p>

  <div class="grid">
    <div class="card">
      <h2>Actions</h2>
      <button id="seedBtn">Seed mock feedback + analyze</button>
      <button id="refreshBtn">Refresh dashboard</button>
      <div id="status" class="muted"></div>

      <h2 style="margin-top:16px;">Insights</h2>
      <div class="insights">
        <div class="kpi">
          <h3>Total feedback</h3>
          <div class="big" id="kpiTotal">-</div>
        </div>
        <div class="kpi">
          <h3>P0 (must do now)</h3>
          <div class="big" id="kpiP0">-</div>
        </div>
      </div>

      <div class="twoCol" style="margin-top:12px;">
        <div>
          <h3>Sentiment</h3>
          <div id="sentiment" class="muted">-</div>
        </div>
        <div>
          <h3>Urgency</h3>
          <div id="urgency" class="muted">-</div>
        </div>
      </div>

      <h3 style="margin-top:14px;">Priority breakdown</h3>
      <div id="priority" class="muted">-</div>

      <h3 style="margin-top:14px;">Top themes</h3>
      <div id="themes" class="muted">-</div>

      <h3 style="margin-top:14px;">Top priority items</h3>
      <div id="topPriority" class="muted">-</div>
    </div>

    <div class="card">
      <h2>Feedback list</h2>
      <div id="list" class="muted">-</div>
    </div>
  </div>

  <div class="card" style="margin-top:24px;">
    <h2>Selected feedback</h2>
    <div id="detail" class="muted">Click an item from the list.</div>
  </div>

<script>
  const el = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"']/g, (m) => ({
      "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"
    }[m]));
  }

  async function refresh() {
    el("status").textContent = "Loading…";

    const [insRes, listRes] = await Promise.all([
      fetch("/api/insights"),
      fetch("/api/feedback")
    ]);

    const insights = await insRes.json();
    const list = await listRes.json();

    // KPIs
    el("kpiTotal").textContent = String(insights.total ?? 0);
    el("kpiP0").textContent = String((insights.priority_counts?.P0 ?? 0));

    // Sentiment breakdown
    const sc = insights.sentiment_counts || {};
    el("sentiment").innerHTML = \`
      <div><span class="pill">positive</span> \${escapeHtml(sc.positive ?? 0)}</div>
      <div><span class="pill">neutral</span> \${escapeHtml(sc.neutral ?? 0)}</div>
      <div><span class="pill">negative</span> \${escapeHtml(sc.negative ?? 0)}</div>
      <div><span class="pill">unknown</span> \${escapeHtml(sc.unknown ?? 0)}</div>
    \`;

    // Urgency breakdown
    const uc = insights.urgency_counts || {};
    el("urgency").innerHTML = \`
      <div><span class="pill">high</span> \${escapeHtml(uc.high ?? 0)}</div>
      <div><span class="pill">medium</span> \${escapeHtml(uc.medium ?? 0)}</div>
      <div><span class="pill">low</span> \${escapeHtml(uc.low ?? 0)}</div>
      <div><span class="pill">unknown</span> \${escapeHtml(uc.unknown ?? 0)}</div>
    \`;

    // Priority breakdown
    const pc = insights.priority_counts || {};
    el("priority").innerHTML = \`
      <div><span class="pill">P0</span> \${escapeHtml(pc.P0 ?? 0)} <span class="muted">(must address now)</span></div>
      <div><span class="pill">P1</span> \${escapeHtml(pc.P1 ?? 0)} <span class="muted">(next sprint)</span></div>
      <div><span class="pill">P2</span> \${escapeHtml(pc.P2 ?? 0)} <span class="muted">(planned)</span></div>
      <div><span class="pill">P3</span> \${escapeHtml(pc.P3 ?? 0)} <span class="muted">(nice-to-have)</span></div>
      <div><span class="pill">unknown</span> \${escapeHtml(pc.unknown ?? 0)}</div>
    \`;

    // Themes
    const themes = insights.top_themes || [];
    if (themes.length === 0) {
      el("themes").textContent = "No themes yet (seed first).";
    } else {
      el("themes").innerHTML = themes.map(t =>
        \`<div><span class="pill">\${escapeHtml(t.theme)}</span> \${escapeHtml(t.count)}</div>\`
      ).join("");
    }

    // Top priority items
    const top = insights.top_priority_items || [];
    if (top.length === 0) {
      el("topPriority").textContent = "No items yet (seed first).";
    } else {
      el("topPriority").innerHTML = top.map(x =>
        \`<div style="margin-bottom:10px;">
           <span class="pill">\${escapeHtml(x.ai_priority || "unknown")}</span>
           <span class="pill">urgency: \${escapeHtml(x.ai_urgency || "unknown")}</span>
           <strong>\${escapeHtml(x.title)}</strong>
           <div class="muted">\${escapeHtml(x.ai_priority_reason || "")}</div>
         </div>\`
      ).join("");
    }

    // List
    el("list").innerHTML = "";
    if (!Array.isArray(list) || list.length === 0) {
      el("list").innerHTML = "<div class='muted'>No feedback yet. Click “Seed mock feedback + analyze”.</div>";
    } else {
      list.forEach(item => {
        const div = document.createElement("div");
        div.className = "list-item";
        div.innerHTML = \`
          <div><strong>\${escapeHtml(item.title)}</strong></div>
          <div class="muted">
            <span class="pill">\${escapeHtml(item.source)}</span>
            <span class="pill">\${escapeHtml(item.ai_sentiment || "unknown")}</span>
            <span class="pill">urgency: \${escapeHtml(item.ai_urgency || "unknown")}</span>
            <span class="pill">\${escapeHtml(item.ai_priority || "unknown")}</span>
            <span>\${escapeHtml(item.created_at)}</span>
          </div>
          <div class="muted">\${escapeHtml(item.ai_summary || "")}</div>
        \`;
        div.onclick = () => loadDetail(item.id);
        el("list").appendChild(div);
      });
    }

    el("status").textContent = "Ready.";
  }

  async function loadDetail(id) {
    el("detail").innerHTML = "Loading...";
    const res = await fetch("/api/feedback/" + id);
    const item = await res.json();

    if (item.error) {
      el("detail").innerHTML = "<div class='muted'>" + escapeHtml(item.error) + "</div>";
      return;
    }

    el("detail").innerHTML = \`
      <div><strong>\${escapeHtml(item.title)}</strong></div>
      <div class="muted">\${escapeHtml(item.source)} • \${escapeHtml(item.created_at)}</div>

      <h3>Original</h3>
      <pre>\${escapeHtml(item.body)}</pre>

      <h3>AI</h3>
      <div class="muted">
        <span class="pill">sentiment: \${escapeHtml(item.ai_sentiment || "unknown")}</span>
        <span class="pill">urgency: \${escapeHtml(item.ai_urgency || "unknown")}</span>
        <span class="pill">priority: \${escapeHtml(item.ai_priority || "unknown")}</span>
      </div>

      <div><strong>Priority reason</strong></div>
      <pre>\${escapeHtml(item.ai_priority_reason || "n/a")}</pre>

      <div><strong>Summary</strong></div>
      <pre>\${escapeHtml(item.ai_summary || "n/a")}</pre>

      <div><strong>Themes</strong></div>
      <pre>\${escapeHtml(item.ai_themes || "n/a")}</pre>
    \`;
  }

  async function seed() {
    el("status").textContent = "Seeding + analyzing…";
    const res = await fetch("/api/seed", { method: "POST" });
    const data = await res.json();
    if (data.error) {
      el("status").textContent = data.error + (data.details ? (" — " + data.details) : "");
      return;
    }
    el("status").textContent = data.skipped ? ("Skipped: " + data.reason) : ("Seed complete: " + (data.inserted ?? 0) + " items.");
    await refresh();
  }

  el("refreshBtn").onclick = refresh;
  el("seedBtn").onclick = seed;

  refresh();
</script>
</body>
</html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
}

function route(url) {
  if (url.pathname === "/") return { kind: "ui" };
  if (url.pathname === "/api/seed") return { kind: "seed" };
  if (url.pathname === "/api/insights") return { kind: "insights" };
  if (url.pathname === "/api/feedback") return { kind: "collection" };
  const m = url.pathname.match(/^\/api\/feedback\/(\d+)$/);
  if (m) return { kind: "item", id: Number(m[1]) };
  return { kind: "other" };
}

function mockFeedbackItems() {
  const now = Date.now();
  const iso = (ms) => new Date(ms).toISOString();

  return [
    {
      source: "support",
      title: "Billing page is confusing for team accounts",
      body: "We couldn’t tell which invoices applied to which sub-account. The UI hides important details and exporting is hard.",
      created_at: iso(now - 1000 * 60 * 60 * 2)
    },
    {
      source: "community",
      title: "Docs are good, but examples for Workers AI are missing",
      body: "I found the high-level docs, but I needed a complete end-to-end example. The binding setup and model naming were unclear.",
      created_at: iso(now - 1000 * 60 * 60 * 5)
    },
    {
      source: "twitter",
      title: "Deploys feel fast, but error messages are cryptic",
      body: "Love the speed. But when a binding is misnamed, the runtime error doesn’t tell me what’s missing. Took too long to debug.",
      created_at: iso(now - 1000 * 60 * 60 * 8)
    },
    {
      source: "email",
      title: "Need better analytics on feedback themes over time",
      body: "We get feedback from multiple channels and want theme trends week over week. A simple dashboard for top themes would help.",
      created_at: iso(now - 1000 * 60 * 60 * 12)
    },
    {
      source: "support",
      title: "Production outage: requests failing after deploy",
      body: "After the latest deploy, our production worker started returning 500s for most requests. Rollback fixed it, but we need root cause and prevention.",
      created_at: iso(now - 1000 * 60 * 60 * 16)
    },
    {
      source: "community",
      title: "Possible security issue: tokens visible in logs",
      body: "We noticed access tokens showing up in logs during error cases. This might be a privacy/security risk and needs urgent guidance.",
      created_at: iso(now - 1000 * 60 * 60 * 18)
    },
    {
      source: "support",
      title: "Feature request: save and share filters",
      body: "In the dashboard, we repeatedly filter by product area and sentiment. It would be great to save filters and share links.",
      created_at: iso(now - 1000 * 60 * 60 * 20)
    },
    {
      source: "community",
      title: "Rate limits on AI calls are unclear",
      body: "When analyzing a batch of items, I’m not sure how many requests per minute are allowed. I’d like clearer guidance and retries.",
      created_at: iso(now - 1000 * 60 * 60 * 22)
    }
  ];
}

async function analyzeWithAI(env, text) {
  if (!env.Ai) {
    throw new Error("Workers AI binding is not configured (expected env.Ai).");
  }

  const prompt = `
Analyze this product feedback.
Return ONLY valid JSON with:
- summary: 1-2 sentences
- sentiment: "positive" | "neutral" | "negative"
- urgency: "low" | "medium" | "high"
- priority: "P0" | "P1" | "P2" | "P3"
- priority_reason: 1 short sentence (why that priority)
- themes: array of exactly 3 short strings

Definitions:
Urgency (time sensitivity):
- high: security/privacy risk, data loss, production outage, widespread billing issues, severe blocking bug
- medium: recurring UX pain, degraded performance, important missing docs, moderate business impact
- low: nice-to-have, minor annoyance, cosmetic issues

Priority (should we prioritize it):
- P0: must do immediately (outage, security, data loss, billing failures)
- P1: should do next sprint (major friction for many users, important missing docs, significant performance regression)
- P2: plan/schedule (valuable improvement, repeated requests, medium impact)
- P3: nice-to-have (small enhancement, low impact)

Feedback:
${text}
`;

  const result = await env.Ai.run("@cf/meta/llama-3.1-8b-instruct", {
    messages: [
      { role: "system", content: "Return only valid JSON. No markdown, no extra text." },
      { role: "user", content: prompt }
    ]
  });

  const raw = (result && (result.response ?? result.result)) ?? result;
  const asText = typeof raw === "string" ? raw : JSON.stringify(raw);

  try {
    const parsed = JSON.parse(asText);
    const themes = Array.isArray(parsed.themes) ? parsed.themes.map((t) => String(t)) : [];
    return {
      summary: String(parsed.summary ?? ""),
      sentiment: String(parsed.sentiment ?? "unknown"),
      urgency: String(parsed.urgency ?? "unknown"),
      priority: String(parsed.priority ?? "unknown"),
      priority_reason: String(parsed.priority_reason ?? ""),
      themes
    };
  } catch {
    return {
      summary: asText.slice(0, 400),
      sentiment: "unknown",
      urgency: "unknown",
      priority: "unknown",
      priority_reason: "",
      themes: []
    };
  }
}

async function seedMockData(env) {
  const existing = await env.DB.prepare("SELECT COUNT(*) as c FROM feedback").first();
  const count = Number(existing?.c ?? 0);
  if (count > 0) {
    return { inserted: 0, skipped: true, reason: "Table already has data. (Delete rows to re-seed.)" };
  }

  const items = mockFeedbackItems();
  let inserted = 0;

  for (const item of items) {
    const insert = await env.DB
      .prepare(
        `INSERT INTO feedback (source, title, body, created_at)
         VALUES (?1, ?2, ?3, ?4)`
      )
      .bind(item.source, item.title, item.body, item.created_at)
      .run();

    const id = Number(insert.meta.last_row_id);

    const analyzed = await analyzeWithAI(env, `${item.title}\n\n${item.body}`);

    await env.DB
      .prepare(
        `UPDATE feedback
         SET ai_summary = ?1,
             ai_sentiment = ?2,
             ai_themes = ?3,
             ai_urgency = ?4,
             ai_priority = ?5,
             ai_priority_reason = ?6
         WHERE id = ?7`
      )
      .bind(
        analyzed.summary,
        analyzed.sentiment,
        JSON.stringify(analyzed.themes),
        analyzed.urgency,
        analyzed.priority,
        analyzed.priority_reason,
        id
      )
      .run();

    inserted += 1;
  }

  return { inserted };
}

async function computeInsights(env) {
  const out = await env.DB
    .prepare(
      `SELECT id, title, ai_summary, ai_sentiment, ai_themes, ai_urgency, ai_priority, ai_priority_reason
       FROM feedback
       ORDER BY id DESC
       LIMIT 200`
    )
    .all();

  const rows = out.results ?? [];

  const sentiment_counts = { positive: 0, neutral: 0, negative: 0, unknown: 0 };
  const urgency_counts = { high: 0, medium: 0, low: 0, unknown: 0 };
  const priority_counts = { P0: 0, P1: 0, P2: 0, P3: 0, unknown: 0 };

  const themeCounts = new Map();

  for (const r of rows) {
    const s = String(r.ai_sentiment ?? "unknown").toLowerCase();
    if (s === "positive") sentiment_counts.positive += 1;
    else if (s === "neutral") sentiment_counts.neutral += 1;
    else if (s === "negative") sentiment_counts.negative += 1;
    else sentiment_counts.unknown += 1;

    const u = String(r.ai_urgency ?? "unknown").toLowerCase();
    if (u === "high") urgency_counts.high += 1;
    else if (u === "medium") urgency_counts.medium += 1;
    else if (u === "low") urgency_counts.low += 1;
    else urgency_counts.unknown += 1;

    const p = String(r.ai_priority ?? "unknown").toUpperCase();
    if (p === "P0") priority_counts.P0 += 1;
    else if (p === "P1") priority_counts.P1 += 1;
    else if (p === "P2") priority_counts.P2 += 1;
    else if (p === "P3") priority_counts.P3 += 1;
    else priority_counts.unknown += 1;

    const rawThemes = r.ai_themes;
    if (rawThemes) {
      try {
        const themes = JSON.parse(rawThemes);
        if (Array.isArray(themes)) {
          for (const t of themes) {
            const theme = String(t).trim().toLowerCase();
            if (!theme) continue;
            themeCounts.set(theme, (themeCounts.get(theme) ?? 0) + 1);
          }
        }
      } catch {
        // ignore
      }
    }
  }

  const top_themes = Array.from(themeCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([theme, count]) => ({ theme, count }));

  // Show top priority items (P0 then P1)
  const prioRank = (p) => (p === "P0" ? 0 : p === "P1" ? 1 : p === "P2" ? 2 : p === "P3" ? 3 : 9);
  const top_priority_items = rows
    .slice()
    .sort((a, b) => prioRank(String(a.ai_priority ?? "unknown").toUpperCase()) - prioRank(String(b.ai_priority ?? "unknown").toUpperCase()))
    .slice(0, 6)
    .map((x) => ({
      id: x.id,
      title: x.title,
      ai_priority: x.ai_priority,
      ai_urgency: x.ai_urgency,
      ai_priority_reason: x.ai_priority_reason
    }));

  return {
    total: rows.length,
    sentiment_counts,
    urgency_counts,
    priority_counts,
    top_themes,
    top_priority_items
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const r = route(url);

    if (request.method === "GET" && r.kind === "ui") {
      return htmlPage();
    }

    if (request.method === "POST" && r.kind === "seed") {
      try {
        const result = await seedMockData(env);
        return json(result, 200);
      } catch (e) {
        return json({ error: "Seeding failed.", details: String(e?.message ?? e) }, 500);
      }
    }

    if (request.method === "GET" && r.kind === "insights") {
      try {
        const insights = await computeInsights(env);
        return json(insights, 200);
      } catch (e) {
        return json({ error: "Insights failed.", details: String(e?.message ?? e) }, 500);
      }
    }

    if (request.method === "GET" && r.kind === "collection") {
      const out = await env.DB
        .prepare(
          `SELECT id, source, title, created_at, ai_summary, ai_sentiment, ai_urgency, ai_priority
           FROM feedback
           ORDER BY id DESC
           LIMIT 50`
        )
        .all();

      return json(out.results ?? [], 200);
    }

    if (request.method === "GET" && r.kind === "item") {
      const row = await env.DB
        .prepare(
          `SELECT id, source, title, body, created_at, ai_summary, ai_sentiment, ai_themes, ai_urgency, ai_priority, ai_priority_reason
           FROM feedback
           WHERE id = ?1`
        )
        .bind(r.id)
        .first();

      if (!row) return notFound();
      return json(row, 200);
    }

    return notFound();
  }
};
