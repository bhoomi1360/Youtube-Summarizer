'use client';

import React, { useState } from 'react';

interface UrlInputProps {
  onSubmit: (url: string) => void;
  isLoading: boolean;
  segmentDuration: number;
  setSegmentDuration: (duration: number) => void;
}

export default function UrlInput({ onSubmit, isLoading, segmentDuration, setSegmentDuration }: UrlInputProps) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmed = url.trim();
    if (!trimmed) { setError('Please paste a YouTube link first.'); return; }
    const ytRegex = /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/.+$/;
    if (!ytRegex.test(trimmed)) { setError('That doesn\'t look like a valid YouTube link.'); return; }
    onSubmit(trimmed);
  };

  return (
    <div className="search-wrapper">
      <form onSubmit={handleSubmit}>
        <div className="search-box">
          {/* YouTube icon */}
          <div className="yt-icon-wrap">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
              <path d="M21.582 7.186a2.506 2.506 0 0 0-1.762-1.773C18.254 5 12 5 12 5s-6.254 0-7.82.413A2.506 2.506 0 0 0 2.418 7.186C2 8.768 2 12.048 2 12.048s0 3.28.418 4.862a2.506 2.506 0 0 0 1.762 1.773C5.746 19.096 12 19.096 12 19.096s6.254 0 7.82-.413a2.506 2.506 0 0 0 1.762-1.773C22 15.328 22 12.048 22 12.048s0-3.28-.418-4.862zM9.954 15.148V8.948l5.228 3.1-5.228 3.1z"/>
            </svg>
          </div>

          <input
            type="text"
            className="url-input"
            placeholder="Paste a YouTube link to analyze..."
            value={url}
            onChange={(e) => { setUrl(e.target.value); if (error) setError(''); }}
            disabled={isLoading}
            autoFocus
          />

          <button type="submit" className="btn-summarize" disabled={isLoading}>
            {isLoading ? (
              <>
                <svg className="spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M21 12a9 9 0 11-6.219-8.56"/>
                </svg>
                Analyzing…
              </>
            ) : (
              <>
                Analyze Video
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14M12 5l7 7-7 7"/>
                </svg>
              </>
            )}
          </button>
        </div>
      </form>

      <div className="duration-selector-wrap">
        <span className="duration-label">Divide video into parts of:</span>
        <div className="duration-options">
          {[
            { label: '5 Minutes', value: 300 },
            { label: '10 Minutes', value: 600 },
            { label: '30 Minutes (Half Hour)', value: 1800 },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`duration-opt-btn ${segmentDuration === opt.value ? 'active' : ''}`}
              onClick={() => setSegmentDuration(opt.value)}
              disabled={isLoading}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="input-error">⚠ {error}</div>}
    </div>
  );
}
