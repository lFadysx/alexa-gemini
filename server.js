import express from "express";

const app = express();
app.use(express.json());

const MODEL = "gemini-3.5-flash-lite";

function resp(text, end = false) {
  return {
    version: "1.0",
    response: {
      outputSpeech: { type: "PlainText", text },
      shouldEndSession: end,
      ...(end
        ? {}
        : { reprompt: { outputSpeech: { type: "PlainText", text: "Pode perguntar." } } })
    }
  };
}

app.get("/", (req, res) => {
  res.status(200).send("OK");
});

app.post("/", async (req, res) => {
  const type = req.body?.request?.type;
  if (type === "LaunchRequest") {
    return res.json(resp("Gemini pronto. O que você quer saber?"));
  }
  if (type === "SessionEndedRequest") {
    return res.json(resp("Até mais.", true));
  }

  const intent = req.body?.request?.intent?.name;
  if (intent === "AMAZON.StopIntent" || intent === "AMAZON.CancelIntent") {
    return res.json(resp("Encerrando.", true));
  }

  const pergunta =
    req.body?.request?.intent?.slots?.pergunta?.value ||
    req.body?.request?.intent?.slots?.query?.value ||
    "";

  if (!pergunta) {
    return res.json(resp("Não entendi. Pode repetir?"));
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.json(resp("Chave do Gemini não configurada."));
  }

  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { text: `Responda curto, claro e direto para voz em pt-BR: ${pergunta}` }
              ]
            }
          ]
        })
      }
    );
    const data = await r.json();
    const texto =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
      "Não consegui responder agora.";
    return res.json(resp(texto));
  } catch {
    return res.json(resp("Erro ao falar com o Gemini."));
  }
});

app.listen(process.env.PORT || 3000);
