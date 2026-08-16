'use client';

import React, { useState } from 'react';
import UrlInput from '../components/UrlInput';
import LoadingState from '../components/LoadingState';
import SummaryDisplay from '../components/SummaryDisplay';
import TimestampSelector, { TranscriptSegment } from '../components/TimestampSelector';
import { VideoSummary } from '../lib/openrouter';

type AppStep = 'input' | 'analyzing' | 'select' | 'summarizing' | 'done';

interface AnalysisResult {
  videoId: string;
  title: string;
  totalDuration: number;
  totalDurationFormatted: string;
  segments: TranscriptSegment[];
}

export default function Home() {
    const [step, setStep] = useState<AppStep>('input');
  const [error, setError] = useState('');
  const [summary, setSummary] = useState<VideoSummary | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [selectedSegmentIds, setSelectedSegmentIds] = useState<Set<string>>(new Set());
  const [segmentDuration, setSegmentDuration] = useState<number>(300);

  // Step 1: Analyze the video (fetch transcript + segment it)
  const handleUrlSubmit = async (url: string, duration: number = segmentDuration) => {
    setError('');
    setSummary(null);
    setAnalysis(null);
    setVideoUrl(url);
    setSelectedSegmentIds(new Set());
    setStep('analyzing');

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, segmentDuration: duration }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to analyze video.');
      }

      setAnalysis(data);
      setSelectedSegmentIds(new Set(data.segments.map((s: any) => s.id)));
      setStep('select');
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to analyze the video.');
      setStep('input');
    }
  };

  // Step 2: Summarize selected segments
  const handleSummarize = async (selectedSegments: TranscriptSegment[]) => {
    setError('');
    setSummary(null);
    setStep('summarizing');

    try {
      const response = await fetch('/api/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          segmentTexts: selectedSegments.map((s) => s.text),
          videoTitle: analysis?.title,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Something went wrong while generating the summary.');
      }

      setSummary(data);
      setStep('done');
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to connect to the server.');
      setStep('select'); // Go back to selection so user can retry
    }
  };

  // Reset everything
  const handleReset = () => {
    setStep('input');
    setError('');
    setSummary(null);
    setAnalysis(null);
    setVideoUrl('');
    setSelectedSegmentIds(new Set());
  };

  return (
    <main className="page-wrapper">
      {/* Hero Header */}
      <header className="hero content-center">
        <div className="hero-badge">
          ✨ Powered by Llama 3.3 70B &amp; Next.js
        </div>
        <h1 className="hero-title">
          YouTube <span className="gradient-word">Summarizer</span>
        </h1>
        <p className="hero-sub">
          Analyze any video, select specific timestamps, and get deep AI-powered notes for only the sections you care about.
        </p>
      </header>

      {/* Step indicator */}
      {step !== 'input' && (
        <div className="step-indicator content-center">
          <div className={`step-pill ${step === 'analyzing' || step === 'select' || step === 'summarizing' || step === 'done' ? 'step-pill--done' : ''}`}>
            <span className="step-pill-num">1</span> Analyze
          </div>
          <div className="step-pill-connector" />
          <div className={`step-pill ${step === 'select' || step === 'summarizing' || step === 'done' ? 'step-pill--active' : 'step-pill--pending'}`}>
            <span className="step-pill-num">2</span> Select Timestamps
          </div>
          <div className="step-pill-connector" />
          <div className={`step-pill ${step === 'done' ? 'step-pill--active' : 'step-pill--pending'}`}>
            <span className="step-pill-num">3</span> Summary
          </div>
        </div>
      )}

      {/* Input Section — always shown unless we've moved past it */}
      {(step === 'input' || step === 'analyzing') && (
        <UrlInput
          onSubmit={handleUrlSubmit}
          isLoading={step === 'analyzing'}
          segmentDuration={segmentDuration}
          setSegmentDuration={setSegmentDuration}
        />
      )}

      {/* Error state */}
      {error && (
        <div className="content-center">
          <div className="glass-card error-card">
            <div className="error-icon">⚠️</div>
            <h4 className="error-title">Something went wrong</h4>
            <p className="error-msg">{error}</p>
            {error.includes('API Key') && (
              <p className="error-hint">
                Verify you created a <code>.env.local</code> file containing <code>OPENROUTER_API_KEY=sk-...</code> in the project directory.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Analyzing loading state */}
      {step === 'analyzing' && <LoadingState label="Analyzing video & fetching transcript…" />}

      {/* Summarizing loading state */}
      {step === 'summarizing' && <LoadingState label="Summarizing selected segments…" />}

      {/* Timestamp Selector */}
      {(step === 'select' || step === 'summarizing') && analysis && (
        <TimestampSelector
          segments={analysis.segments}
          videoId={analysis.videoId}
          totalDurationFormatted={analysis.totalDurationFormatted}
          onSummarize={handleSummarize}
          isLoading={step === 'summarizing'}
          selectedSegmentIds={selectedSegmentIds}
          setSelectedSegmentIds={setSelectedSegmentIds}
          segmentDuration={segmentDuration}
          onDurationChange={async (newDuration) => {
            setSegmentDuration(newDuration);
            await handleUrlSubmit(videoUrl, newDuration);
          }}
        />
      )}

      {/* Summary result */}
      {step === 'done' && summary && (
        <>
          <SummaryDisplay summary={summary} videoUrl={videoUrl} />
          <div className="content-center" style={{ textAlign: 'center', display: 'flex', gap: '1rem', justifyContent: 'center', marginTop: '1.5rem', marginBottom: '3rem', flexWrap: 'wrap' }}>
            <button className="btn-secondary" onClick={() => setStep('select')}>
              ← Adjust Selected Segments
            </button>
            <button className="btn-new-video" onClick={handleReset}>
              🔄 Summarize Another Video
            </button>
          </div>
        </>
      )}

      {/* Footer */}
      <footer className="footer">
        <p>© 2026 YouTube Summarizer. Made with Antigravity.</p>
        <p style={{ marginTop: '0.25rem', opacity: 0.6 }}>
          Supports videos with standard captions or auto-generated transcripts.
        </p>
      </footer>
    </main>
  );
}
