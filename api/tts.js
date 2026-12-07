export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY belum diatur di server.' });
  }

  try {
    const { voiceName = 'Kore', style = '', script = '' } = req.body || {};
    if (!script.trim()) {
      return res.status(400).json({ error: 'Naskah teks wajib diisi.' });
    }

    const finalPrompt = style.trim()
      ? `Bacakan teks berikut persis kata per kata dengan gaya: ${style.trim()}.\n\nTeks:\n"${script.trim()}"`
      : `Bacakan teks berikut persis kata per kata:\n\n"${script.trim()}"`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${apiKey}`,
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

    const part = data.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
    if (!part) {
      return res.status(500).json({ error: 'Audio tidak ditemukan di respons API.' });
    }

    return res.status(200).json({
      mimeType: part.inlineData.mimeType || 'audio/pcm',
      base64Data: part.inlineData.data
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Terjadi kesalahan server.' });
  }
}