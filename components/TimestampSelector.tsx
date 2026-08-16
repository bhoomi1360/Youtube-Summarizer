'use client';

import React, { useState } from 'react';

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

interface TimestampSelectorProps {
  segments: TranscriptSegment[];
  videoId: string;
  totalDurationFormatted: string;
  onSummarize: (selectedSegments: TranscriptSegment[]) => void;
  isLoading: boolean;
  selectedSegmentIds: Set<string>;
  setSelectedSegmentIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  segmentDuration: number;
  onDurationChange: (newDuration: number) => void;
}

export default function TimestampSelector({
  segments,
  videoId,
  totalDurationFormatted,
  onSummarize,
  isLoading,
  selectedSegmentIds,
  setSelectedSegmentIds,
  segmentDuration,
  onDurationChange,
}: TimestampSelectorProps) {
  const selected = selectedSegmentIds;
  const setSelected = setSelectedSegmentIds;

  const toggleSegment = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectAll = () => setSelected(new Set(segments.map((s) => s.id)));
  const clearAll = () => setSelected(new Set());

  const selectedCount = selected.size;
  const totalWords = segments
    .filter((s) => selected.has(s.id))
    .reduce((acc, s) => acc + s.wordCount, 0);

  const handleSummarize = () => {
    const chosen = segments.filter((s) => selected.has(s.id));
    if (chosen.length === 0) return;
    onSummarize(chosen);
  };

  return (
    <div className="ts-wrapper content-center">
      {/* Header */}
      <div className="ts-header glass-card">
        <div className="ts-header-top">
          <div className="ts-header-left">
            <div className="ts-badge">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z" />
              </svg>
              Video Analyzed
            </div>
            <h2 className="ts-title">Select Timestamps to Summarize</h2>
            <p className="ts-subtitle">
              {segments.length} segments · {totalDurationFormatted} total · Choose which parts to include
            </p>
            <div className="ts-duration-adjust">
              <span className="ts-duration-adjust-label">Segment size:</span>
              <div className="ts-duration-adjust-btns">
                {[
                  { label: '5 Min', value: 300 },
                  { label: '10 Min', value: 600 },
                  { label: '30 Min', value: 1800 },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`ts-duration-btn ${segmentDuration === opt.value ? 'active' : ''}`}
                    onClick={() => onDurationChange(opt.value)}
                    disabled={isLoading}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="ts-preview">
            <iframe
              src={`https://www.youtube.com/embed/${videoId}`}
              className="ts-embed"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              title="Video preview"
            />
          </div>
        </div>

        {/* Controls */}
        <div className="ts-controls">
          <div className="ts-selection-info">
            <span className="ts-sel-count">{selectedCount} of {segments.length} selected</span>
            <span className="ts-sel-words">~{totalWords.toLocaleString()} words</span>
          </div>
          <div className="ts-control-btns">
            <button className="ts-ctrl-btn" onClick={selectAll} disabled={isLoading}>
              Select All
            </button>
            <button className="ts-ctrl-btn" onClick={clearAll} disabled={isLoading}>
              Clear
            </button>
          </div>
        </div>

        {/* Progress bar showing selection coverage */}
        <div className="ts-coverage-bar-wrap">
          <div className="ts-coverage-bar">
            {segments.map((seg) => (
              <div
                key={seg.id}
                className={`ts-coverage-seg ${selected.has(seg.id) ? 'ts-coverage-seg--active' : ''}`}
                style={{ flex: seg.wordCount }}
                title={seg.label}
              />
            ))}
          </div>
          <span className="ts-coverage-label">Coverage</span>
        </div>
      </div>

      {/* Segment list */}
      <div className="ts-segments">
        {segments.map((seg, idx) => {
          const isSelected = selected.has(seg.id);
          return (
            <button
              key={seg.id}
              className={`ts-seg-card ${isSelected ? 'ts-seg-card--selected' : ''}`}
              onClick={() => toggleSegment(seg.id)}
              disabled={isLoading}
              aria-pressed={isSelected}
            >
              <div className="ts-seg-check">
                {isSelected ? (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                  </svg>
                ) : (
                  <div className="ts-seg-check-empty" />
                )}
              </div>

              <div className="ts-seg-body">
                <div className="ts-seg-top">
                  <span className="ts-seg-num">Part {idx + 1}</span>
                  <span className="ts-seg-time">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" style={{ opacity: 0.6 }}>
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm.5 5H11v6l5.25 3.15.75-1.23-4.5-2.67V7z" />
                    </svg>
                    {seg.startFormatted} – {seg.endFormatted}
                  </span>
                  <span className="ts-seg-words">{seg.wordCount.toLocaleString()} words</span>
                </div>
                <p className="ts-seg-preview">{seg.text.substring(0, 140)}…</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Summarize CTA */}
      <div className="ts-cta">
        {selectedCount === 0 && (
          <p className="ts-warn">⚠ Select at least one segment to summarize.</p>
        )}
        <button
          className="btn-summarize ts-cta-btn"
          onClick={handleSummarize}
          disabled={isLoading || selectedCount === 0}
        >
          {isLoading ? (
            <>
              <svg className="spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M21 12a9 9 0 11-6.219-8.56" />
              </svg>
              Summarizing {selectedCount} segment{selectedCount !== 1 ? 's' : ''}…
            </>
          ) : (
            <>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
                <polyline points="10 9 9 9 8 9" />
              </svg>
              Summarize {selectedCount} Segment{selectedCount !== 1 ? 's' : ''}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
