import { NextRequest, NextResponse } from 'next/server';
import { YoutubeTranscript } from 'youtube-transcript';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Helper to extract YouTube video ID
function extractVideoId(url: string): string | null {
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11 ? match[2] : null;
}

// Format seconds to MM:SS or HH:MM:SS
function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export interface TranscriptSegment {
  id: string;
  startSeconds: number;
  endSeconds: number;
  startFormatted: string;
  endFormatted: string;
  label: string;
  text: string;
  wordCount: number;
}

export interface AnalysisResult {
  videoId: string;
  title: string;
  totalDuration: number;
  totalDurationFormatted: string;
  segments: TranscriptSegment[];
}

export async function POST(req: NextRequest) {
  try {
    const { url, segmentDuration } = await req.json();

    if (!url) {
      return NextResponse.json({ error: 'YouTube URL is required' }, { status: 400 });
    }

    const videoId = extractVideoId(url);
    if (!videoId) {
      return NextResponse.json(
        { error: 'Invalid YouTube URL. Please provide a valid YouTube video link.' },
        { status: 400 }
      );
    }

    // Fetch raw transcript with offset/duration info
    let rawParts: { text: string; offset: number; duration: number }[] = [];
    try {
      rawParts = await YoutubeTranscript.fetchTranscript(videoId);
    } catch (error: any) {
      console.error('Transcript error:', error);
      return NextResponse.json(
        {
          error:
            'Could not retrieve transcript for this video. Please make sure the video is public and has captions/subtitles enabled.',
        },
        { status: 404 }
      );
    }

    if (!rawParts || rawParts.length === 0) {
      return NextResponse.json({ error: 'The transcript for this video is empty.' }, { status: 400 });
    }

    // Group into segments
    const SEGMENT_SECONDS = Number(segmentDuration) || 300;
    const segmentsMap: Map<number, { texts: string[]; startOffset: number; endOffset: number }> = new Map();

    for (const part of rawParts) {
      const offsetSec = part.offset / 1000;
      const bucket = Math.floor(offsetSec / SEGMENT_SECONDS);
      if (!segmentsMap.has(bucket)) {
        segmentsMap.set(bucket, { texts: [], startOffset: offsetSec, endOffset: offsetSec });
      }
      const seg = segmentsMap.get(bucket)!;
      seg.texts.push(part.text);
      seg.endOffset = offsetSec + part.duration / 1000;
    }

    const lastPart = rawParts[rawParts.length - 1];
    const totalDuration = lastPart.offset / 1000 + lastPart.duration / 1000;

    const segments: TranscriptSegment[] = Array.from(segmentsMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([bucket, seg], idx) => {
        const text = seg.texts.join(' ').replace(/\s+/g, ' ').trim();
        const label = `Part ${idx + 1}: ${formatTime(seg.startOffset)} – ${formatTime(seg.endOffset)}`;
        return {
          id: `seg-${bucket}`,
          startSeconds: Math.floor(seg.startOffset),
          endSeconds: Math.ceil(seg.endOffset),
          startFormatted: formatTime(seg.startOffset),
          endFormatted: formatTime(seg.endOffset),
          label,
          text,
          wordCount: text.split(/\s+/).length,
        };
      });

    return NextResponse.json({
      videoId,
      title: `Video Analysis`,
      totalDuration: Math.ceil(totalDuration),
      totalDurationFormatted: formatTime(totalDuration),
      segments,
    } satisfies AnalysisResult);
  } catch (error: any) {
    console.error('Analysis error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
