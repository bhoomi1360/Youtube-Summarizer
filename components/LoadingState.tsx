'use client';

import React, { useEffect, useState } from 'react';

interface LoadingStateProps {
  label?: string;
}

export default function LoadingState({ label }: LoadingStateProps) {
  const [step, setStep] = useState(0);

  const analyzeSteps = [
    'Connecting to YouTube API...',
    'Fetching video transcript & captions...',
    'Parsing timestamps & building segments...',
    'Preparing segment selector...',
  ];

  const summarizeSteps = [
    'Processing selected segments...',
    'Performing deep content analysis...',
    'Generating structured notes & key points...',
    'Building your comprehensive summary...',
  ];

  const isSummarizing = label?.toLowerCase().includes('summariz');
  const steps = isSummarizing ? summarizeSteps : analyzeSteps;

  useEffect(() => {
    setStep(0);
    const timer = setInterval(() => {
      setStep((prev) => {
        if (prev < steps.length - 1) {
          return prev + 1;
        }
        return prev;
      });
    }, 4000);

    return () => clearInterval(timer);
  }, [steps.length]);

  return (
    <div className="loading-wrapper content-center">
      <div className="glass-card loading-card">
        <div className="spinner-ring"></div>
        <h3 className="loading-title">{label || 'Processing…'}</h3>
        <p className="loading-sub">This may take a moment. Please wait.</p>

        <ul className="step-list">
          {steps.map((text, idx) => {
            let statusClass = 'pending';
            let dotContent = '';

            if (idx < step) {
              statusClass = 'done';
              dotContent = '✓';
            } else if (idx === step) {
              statusClass = 'active';
              dotContent = '●';
            }

            return (
              <li key={idx} className="step-item">
                <span className={`step-dot ${statusClass}`}>{dotContent}</span>
                <span className={`step-text ${statusClass}`}>{text}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
