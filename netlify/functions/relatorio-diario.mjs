import { getStore } from "@netlify/blobs";
import { Resend } from "resend";

export const config = { schedule: "@daily" };

function escapar(valor) {
  return String(valor ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export default async () => {
  const store = getStore("labirinto-telemetria");
  const logs = (await store.get("logs-24h", { type: "json" })) ?? [];

  if (!logs.length) {
    return new Response(JSON.stringify({ enviados: 0 }), {
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  }

  const linhas = logs
    .map(
      (evento) => `<tr>
        <td>${escapar(evento.ts)}</td>
        <td>${escapar(evento.ip)}</td>
        <td>${escapar(evento.tipo)}</td>
        <td>${escapar(evento.sala)}</td>
        <td>${escapar(evento.ua)}</td>
      </tr>`
    )
    .join("");

  const bots = logs.filter((evento) => evento.tipo === "AGENTE / BOT").length;
  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<body>
  <h1>Relatório diário — Labirinto Agêntico</h1>
  <p>${logs.length} movimentos no ciclo. ${bots} classificados como AGENTE / BOT.</p>
  <table border="1" cellpadding="6" cellspacing="0">
    <thead>
      <tr>
        <th>Quando (UTC)</th>
        <th>IP mascarado</th>
        <th>Tipo</th>
        <th>Sala</th>
        <th>User-Agent</th>
      </tr>
    </thead>
    <tbody>
      ${linhas}
    </tbody>
  </table>
</body>
</html>`;

  const resend = new Resend(process.env.RESEND_API_KEY);
  await resend.emails.send({
    from: "Labirinto Agêntico <onboarding@resend.dev>",
    to: process.env.ADMIN_EMAIL,
    subject: `Relatório diário do labirinto (${logs.length} movimentos)`,
    html,
  });

  await store.setJSON("logs-24h", []);

  return new Response(JSON.stringify({ enviados: logs.length }), {
    headers: { "content-type": "application/json; charset=utf-8" },
  });
};
