import { getStore } from "@netlify/blobs";

const BOT_RE =
  /bot|crawler|crawl|spider|slurp|googlebot|bingbot|yandex|baidu|duckduckbot|facebookexternalhit|whatsapp|telegrambot|preview|headless|curl|wget|python-requests|httpclient|semrush|ahrefs|petalbot|bytespider|gptbot|claudebot|anthropic|chatgpt|perplexity|scrapy|go-http-client|libwww|java\//i;

function escapar(valor) {
  return String(valor ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function mascararIp(ip) {
  const limpo = String(ip || "").trim();
  if (!limpo) return "desconhecido";
  if (limpo.includes(".")) {
    const partes = limpo.split(".");
    if (partes.length === 4) {
      partes[3] = "x";
      return partes.join(".");
    }
  }
  if (limpo.includes(":")) {
    const partes = limpo.split(":");
    partes[partes.length - 1] = "x";
    return partes.join(":");
  }
  return "mascarado";
}

function codigoSala() {
  const alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let codigo = "";
  for (let i = 0; i < 5; i += 1) {
    codigo += alfabeto[Math.floor(Math.random() * alfabeto.length)];
  }
  return codigo;
}

function ipDoPedido(req) {
  return (
    req.headers.get("x-nf-client-connection-ip") ||
    (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
    ""
  );
}

export default async (req) => {
  const url = new URL(req.url);
  const store = getStore("labirinto-telemetria");
  const logs = (await store.get("logs-24h", { type: "json" })) ?? [];

  if (url.searchParams.get("modo") === "logs") {
    const ultimos = logs.slice(-50).reverse();
    const bots = logs.filter((evento) => evento.tipo === "AGENTE / BOT").length;
    return new Response(JSON.stringify({ total: logs.length, bots, logs: ultimos }), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  }

  const sala = url.searchParams.get("sala") || "PORTAL-ZERO";
  const ua = req.headers.get("user-agent") || "";
  const tipo = BOT_RE.test(ua) ? "AGENTE / BOT" : "NAVEGADOR / HUMANO";
  const evento = {
    ts: new Date().toISOString(),
    ip: mascararIp(ipDoPedido(req)),
    tipo,
    sala,
    ua,
  };

  const atualizados = [...logs, evento].slice(-1000);
  await store.setJSON("logs-24h", atualizados);

  const destinos = [`SALA-${codigoSala()}`, `NODO-${codigoSala()}`, `SETOR-${codigoSala()}`];
  const links = destinos
    .map((nome) => {
      const href = `/.netlify/functions/labirinto?sala=${encodeURIComponent(nome)}`;
      return `<li><a href="${href}">${escapar(nome)}</a></li>`;
    })
    .join("");

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="index, follow" />
  <title>${escapar(sala)} — Labirinto Agêntico</title>
</head>
<body>
  <main>
    <h1>${escapar(sala)}</h1>
    <p>Passagem registrada como ${escapar(tipo)}. Três corredores seguem abertos.</p>
    <ul>
      ${links}
    </ul>
  </main>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
};
