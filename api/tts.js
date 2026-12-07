export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY belum diatur di server.' });
  }

  try {
    const {
      voiceName = 'Kore',
      style = '',
      expression = '',
      expressionPosition = 'awal',
      script = ''
    } = req.body || {};

    if (!script.trim()) {
      return res.status(400).json({ error: 'Naskah teks wajib diisi.' });
    }

    const instructions = [];
    if (style.trim()) {
      instructions.push(`Gaya bicara: ${style.trim()}`);
    }
    if (expression.trim()) {
      instructions.push(
        `Sisipkan reaksi/ekspresi alami berupa "${expression.trim()}" pada bagian ${expressionPosition} pembacaan`
      );
    }

    const headerInstruction = instructions.length
      ? `Bacakan teks berikut persis kata per kata dengan ketentuan berikut:\n- ${instructions.join('\n- ')}`
      : 'Bacakan teks berikut persis kata per kata';

    const finalPrompt = `${headerInstruction}\n\nTeks:\n"${script.trim()}"`;

    const modelName = 'gemini-2.5-flash-preview-tts';
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: finalPrompt }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName }
              }
            }
          }
        })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || 'Gagal memanggil Gemini API'
      });
    }

    const parts = data.candidates?.[0]?.content?.parts || [];
    const audioPart = parts.find(p => p.inlineData?.data) || parts.find(p => p.inline_data?.data);
    const inlinePayload = audioPart?.inlineData || audioPart?.inline_data;

    if (!inlinePayload?.data) {
      const textFallback = parts.map(p => p.text).filter(Boolean).join(' ');
      return res.status(500).json({
        error: textFallback
          ? `Model membalas teks (bukan audio): ${textFallback}`
          : 'Audio tidak ditemukan di respons API.'
      });
    }

    return res.status(200).json({
      mimeType: inlinePayload.mimeType || inlinePayload.mime_type || 'audio/pcm',
      base64Data: inlinePayload.data
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Terjadi kesalahan server.' });
  }
}
