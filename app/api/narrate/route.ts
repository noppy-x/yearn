import { NextRequest, NextResponse } from 'next/server';

const VOICE_MAP: Record<string, string | undefined> = {
  velvet: process.env.ELEVENLABS_VOICE_VELVET,
  raw:    process.env.ELEVENLABS_VOICE_RAW,
  cold:   process.env.ELEVENLABS_VOICE_COLD,
};

export async function POST(req: NextRequest) {
  try {
    const { story, voice = 'velvet' } = await req.json() as { story: string; voice?: string };

    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      console.error('[/api/narrate] ELEVENLABS_API_KEY is not set');
      return NextResponse.json({ error: 'ElevenLabs API key not configured' }, { status: 500 });
    }

    const voiceId = VOICE_MAP[voice] ?? VOICE_MAP.velvet;
    if (!voiceId) {
      console.error('[/api/narrate] voice ID not found for voice:', voice, '| VOICE_MAP:', VOICE_MAP);
      return NextResponse.json({ error: 'Voice ID not configured' }, { status: 500 });
    }

    const full = story.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    // ElevenLabs latency is ~55 chars/sec; >2500 chars takes too long for browser autoplay
    const text = full.slice(0, 2500);
    console.log('[/api/narrate] voice:', voice, '| voiceId:', voiceId, '| text length:', text.length, '(full:', full.length, ')');

    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        'Accept': 'audio/mpeg',
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: { stability: 0.5, similarity_boost: 0.75 },
      }),
    });

    if (!res.ok) {
      const msg = await res.text();
      console.error('[/api/narrate] ElevenLabs error:', msg);
      return NextResponse.json({ error: 'TTS generation failed' }, { status: res.status });
    }

    const audio = await res.arrayBuffer();
    return new NextResponse(audio, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(audio.byteLength),
      },
    });
  } catch (err) {
    console.error('[/api/narrate]', err);
    return NextResponse.json({ error: 'Narration failed' }, { status: 500 });
  }
}
