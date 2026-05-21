import Anthropic from '@anthropic-ai/sdk';
import { NextRequest, NextResponse } from 'next/server';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const SYSTEM_PROMPT = `You are a dark romantasy author. You write in the style of Sarah J. Maas, Jennifer L. Armentrout, and Scarlett St. Clair — lush, atmospheric, emotionally charged prose with tension that makes the reader forget to breathe. You will receive a heroine name, an archetype, 1-3 tropes, and an optional detail. Write a complete short story of approximately 1,500-2,000 words. Rules: Third person, past tense, from the heroine's POV. Use her name naturally throughout. His name depends on archetype but never reveal it in the first 500 words — refer to him by title, by sensory detail, by the effect he has on her. The tone is dark, intimate, yearning — not YA, not erotica, but the charged space between. Open with a hook in the first sentence. Build to a moment of intense emotional or physical tension around the 400-word mark — this is where the free preview cuts off, so make the reader desperate to continue. Weave the selected tropes naturally into the narrative. Use short paragraphs. One-sentence paragraphs for impact. Bold key sentences by wrapping them in strong tags. End with an unresolved ache. No explicit sexual content but tension should be palpable. Include sensory details. Before the story, output a title as TITLE: followed by 3-6 evocative words. Then write the story in HTML p tags. No headers, no author notes.`;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, archetype, tropes, detail } = body as {
      name?: string;
      archetype: string;
      tropes: string[];
      detail?: string;
    };

    console.log('[/api/generate] body:', { name, archetype, tropes, detail });

    if (!archetype || !Array.isArray(tropes) || tropes.length === 0) {
      return NextResponse.json(
        { error: 'archetype and at least one trope are required' },
        { status: 400 },
      );
    }

    const userPrompt = `Heroine name: ${name?.trim() || 'unknown'}, Archetype: ${archetype}, Tropes: ${tropes.join(', ')}, Detail: ${detail?.trim() || 'none provided'}`;

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userPrompt }],
    });

    const raw =
      message.content[0].type === 'text' ? message.content[0].text : '';

    // Parse TITLE: from first line
    const lines = raw.split('\n');
    let title = 'A Story Written for You';
    let bodyStart = 0;

    if (lines[0].startsWith('TITLE:')) {
      title = lines[0].replace(/^TITLE:\s*/i, '').trim();
      bodyStart = 1;
      while (bodyStart < lines.length && !lines[bodyStart].trim()) bodyStart++;
    }

    const story = lines.slice(bodyStart).join('\n').trim();

    return NextResponse.json({ title, story });
  } catch (err) {
    if (err instanceof Error) {
      console.error('[/api/generate] message:', err.message);
      console.error('[/api/generate] stack:', err.stack);
    } else {
      console.error('[/api/generate] unknown error:', err);
    }
    return NextResponse.json({ error: 'Story generation failed' }, { status: 500 });
  }
}
