import { NextRequest, NextResponse } from 'next/server';
import { summarizeTranscript } from '../../../lib/openrouter';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const { segmentTexts, videoTitle } = await req.json();

    if (!segmentTexts || !Array.isArray(segmentTexts) || segmentTexts.length === 0) {
      return NextResponse.json({ error: 'No segment texts provided.' }, { status: 400 });
    }

    // Concatenate selected segments into a single transcript
    const combinedTranscript = segmentTexts.join('\n\n---\n\n');

    try {
      const summary = await summarizeTranscript(combinedTranscript, videoTitle);
      return NextResponse.json(summary);
    } catch (aiError: any) {
      console.error('AI Summarization error:', aiError);
      return NextResponse.json(
        {
          error: `AI Summarization failed: ${aiError.message || 'Unknown error'}. Please verify your API Key.`,
        },
        { status: 500 }
      );
    }
  } catch (error: any) {
    console.error('Request error:', error);
    return NextResponse.json({ error: error.message || 'An internal server error occurred' }, { status: 500 });
  }
}
