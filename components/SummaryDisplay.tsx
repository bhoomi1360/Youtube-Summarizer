'use client';

import React, { useState } from 'react';
import { VideoSummary } from '../lib/openrouter';

interface SummaryDisplayProps {
  summary: VideoSummary;
  videoUrl: string;
}

// Custom Markdown Renderer that matches the existing glassmorphism styling
function renderMarkdown(text: string): React.ReactNode {
  if (!text) return null;

  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let currentKey = 0;

  let inCodeBlock = false;
  let codeLines: string[] = [];

  let inList = false;
  let listItems: string[] = [];

  let inTable = false;
  let tableRows: string[][] = [];

  const flushList = () => {
    if (listItems.length > 0) {
      elements.push(
        <ul key={`list-${currentKey++}`} className="markdown-list">
          {listItems.map((item, idx) => (
            <li key={idx}>{parseInline(item)}</li>
          ))}
        </ul>
      );
      listItems = [];
      inList = false;
    }
  };

  const flushCodeBlock = () => {
    if (codeLines.length > 0) {
      elements.push(
        <pre key={`code-${currentKey++}`} className="markdown-code-block">
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      codeLines = [];
      inCodeBlock = false;
    }
  };

  const flushTable = () => {
    if (tableRows.length > 0) {
      const cleanRows = tableRows.filter(row => !row.every(cell => /^[:-|-]+$/.test(cell.trim())));
      if (cleanRows.length > 0) {
        const headerRow = cleanRows[0];
        const bodyRows = cleanRows.slice(1);
        elements.push(
          <div key={`table-wrapper-${currentKey++}`} className="markdown-table-wrapper">
            <table className="markdown-table">
              <thead>
                <tr>
                  {headerRow.map((cell, idx) => (
                    <th key={idx}>{parseInline(cell)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bodyRows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx}>{parseInline(cell || '')}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      tableRows = [];
      inTable = false;
    }
  };

  const parseInline = (str: string): React.ReactNode[] => {
    const parts: React.ReactNode[] = [];
    const regex = /(\*\*.*?\*\*|\*.*?\*|`.*?`)/g;
    const tokens = str.split(regex);
    
    tokens.forEach((token, idx) => {
      if (token.startsWith('**') && token.endsWith('**')) {
        parts.push(<strong key={idx}>{token.slice(2, -2)}</strong>);
      } else if (token.startsWith('*') && token.endsWith('*')) {
        parts.push(<em key={idx}>{token.slice(1, -1)}</em>);
      } else if (token.startsWith('`') && token.endsWith('`')) {
        parts.push(<code key={idx} className="markdown-inline-code">{token.slice(1, -1)}</code>);
      } else {
        parts.push(token);
      }
    });
    
    return parts;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // 1. Code Block
    if (trimmed.startsWith('```')) {
      if (inCodeBlock) {
        flushCodeBlock();
      } else {
        flushList();
        flushTable();
        inCodeBlock = true;
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(line);
      continue;
    }

    // 2. Table
    if (trimmed.startsWith('|')) {
      flushList();
      inTable = true;
      const cells = line.split('|').map(c => c.trim()).slice(1);
      if (line.endsWith('|')) {
        cells.pop();
      }
      tableRows.push(cells);
      continue;
    } else if (inTable) {
      flushTable();
    }

    // 3. Headings
    if (trimmed.startsWith('###')) {
      flushList();
      elements.push(<h3 key={currentKey++} className="markdown-h3">{parseInline(trimmed.slice(3).trim())}</h3>);
      continue;
    }
    if (trimmed.startsWith('##')) {
      flushList();
      elements.push(<h4 key={currentKey++} className="markdown-h4">{parseInline(trimmed.slice(2).trim())}</h4>);
      continue;
    }
    if (trimmed.startsWith('#')) {
      flushList();
      elements.push(<h2 key={currentKey++} className="markdown-h2">{parseInline(trimmed.slice(1).trim())}</h2>);
      continue;
    }

    // 4. Blockquote
    if (trimmed.startsWith('>')) {
      flushList();
      elements.push(<blockquote key={currentKey++} className="markdown-blockquote">{parseInline(trimmed.slice(1).trim())}</blockquote>);
      continue;
    }

    // 5. Lists
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || /^\d+\.\s/.test(trimmed)) {
      inList = true;
      const cleanItem = trimmed.replace(/^[-*]\s+/, '').replace(/^\d+\.\s+/, '');
      listItems.push(cleanItem);
      continue;
    } else if (inList) {
      flushList();
    }

    // 6. Plain Text / Paragraph
    if (trimmed.length > 0) {
      elements.push(<p key={currentKey++} className="markdown-p">{parseInline(line)}</p>);
    } else {
      elements.push(<div key={currentKey++} className="markdown-space"></div>);
    }
  }

  flushList();
  flushTable();
  flushCodeBlock();

  return <>{elements}</>;
}

export default function SummaryDisplay({ summary, videoUrl }: SummaryDisplayProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'notes' | 'takeaways'>('overview');
  const [copying, setCopying] = useState(false);

  // Defensive: ensure arrays are always arrays even if AI returns undefined
  const keyPoints    = Array.isArray(summary.keyPoints)    ? summary.keyPoints    : [];
  const detailedNotes = Array.isArray(summary.detailedNotes) ? summary.detailedNotes : [];
  const takeaways    = Array.isArray(summary.takeaways)    ? summary.takeaways    : [];
  const topics       = Array.isArray(summary.topics)       ? summary.topics       : [];

  const handleCopyNotes = () => {
    setCopying(true);
    const notesText = `
${summary.title || 'Video Notes'}
========================

OVERVIEW
--------
${summary.overview || ''}

KEY POINTS
----------
${keyPoints.map((kp, idx) => `${idx + 1}. ${kp}`).join('\n')}

DETAILED NOTES
--------------
${detailedNotes.map(n => `▸ ${n.heading}\n${n.content}`).join('\n\n')}

KEY TAKEAWAYS
-------------
${takeaways.map(t => `• ${t}`).join('\n')}
    `.trim();

    navigator.clipboard.writeText(notesText);
    setTimeout(() => setCopying(false), 2000);
  };

  const handleDownloadNotes = async () => {
    try {
      const { jsPDF } = await import('jspdf');
      
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });
      
      const margin = 20;
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const maxLineWidth = pageWidth - 2 * margin;
      
      let y = margin;
      
      const checkPageBreak = (heightNeeded: number) => {
        if (y + heightNeeded > pageHeight - margin) {
          doc.addPage();
          y = margin;
        }
      };
      
      const addText = (text: string, size = 10, style = 'normal', color = [51, 51, 51], spacing = 4) => {
        doc.setFont('helvetica', style);
        doc.setFontSize(size);
        doc.setTextColor(color[0], color[1], color[2]);
        
        const cleanLines = cleanMarkdown(text);
        const lines = doc.splitTextToSize(cleanLines, maxLineWidth);
        const lineHeight = size * 0.45; // mm per line
        
        for (const line of lines) {
          checkPageBreak(lineHeight);
          doc.text(line, margin, y);
          y += lineHeight;
        }
        y += spacing;
      };

      const cleanMarkdown = (text: string): string => {
        if (!text) return '';
        return text
          .replace(/^#+\s+(.*)$/gm, '$1')
          .replace(/\*\*(.*?)\*\*/g, '$1')
          .replace(/\*(.*?)\*/g, '$1')
          .replace(/`(.*?)`/g, '$1')
          .replace(/```[a-z]*\n/gi, '')
          .replace(/```/g, '')
          .replace(/^[-\*]\s+/gm, '• ')
          .trim();
      };
      
      // 1. Title Accent Header
      doc.setDrawColor(139, 92, 246); // purple
      doc.setLineWidth(0.8);
      doc.line(margin, y, pageWidth - margin, y);
      y += 6;
      
      // 2. Main Title
      addText(summary.title || 'Video Study Guide', 20, 'bold', [17, 17, 17], 2);
      
      // 3. Subtitle (Video URL Source)
      addText(`Source: ${videoUrl}`, 9, 'italic', [100, 116, 139], 6);
      
      // 4. Subtle divider
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.2);
      doc.line(margin, y, pageWidth - margin, y);
      y += 6;
      
      // 5. Overview
      if (summary.overview) {
        addText('LECTURE OVERVIEW', 12, 'bold', [139, 92, 246], 3);
        addText(summary.overview, 10, 'normal', [51, 51, 51], 8);
      }
      
      // 6. Key Points
      if (keyPoints.length > 0) {
        addText('CORE ACADEMIC CONCEPTS', 12, 'bold', [139, 92, 246], 3);
        keyPoints.forEach((point, idx) => {
          addText(`${idx + 1}. ${point}`, 10, 'normal', [51, 51, 51], 4);
        });
        y += 4;
      }
      
      // 7. Detailed Notes
      if (detailedNotes.length > 0) {
        addText('TEXTBOOK NOTES', 12, 'bold', [139, 92, 246], 4);
        detailedNotes.forEach((note) => {
          // Heading
          addText(note.heading, 11, 'bold', [17, 17, 17], 2);
          // Content
          addText(note.content, 10, 'normal', [51, 51, 51], 6);
        });
        y += 4;
      }
      
      // 8. Key Takeaways
      if (takeaways.length > 0) {
        addText('LECTURE TAKEAWAYS', 12, 'bold', [139, 92, 246], 3);
        takeaways.forEach((takeaway) => {
          addText(`• ${takeaway}`, 10, 'normal', [51, 51, 51], 4);
        });
      }
      
      // Generate filename
      const safeTitle = (summary.title || 'study_guide')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');
      
      doc.save(`${safeTitle || 'study-guide'}.pdf`);
    } catch (err) {
      console.error('Failed to generate PDF:', err);
      alert('Failed to generate PDF. Please try again.');
    }
  };

  return (
    <div className="summary-wrapper">
      {/* Summary Header */}
      <div className="glass-card summary-header">
        <div className="summary-meta">
          <div className="summary-badge">
            <span className="icon">✨</span> Detailed Video Study Guide
          </div>
          <a href={videoUrl} target="_blank" rel="noopener noreferrer" className="summary-link">
            Watch Video ↗
          </a>
        </div>

        <h2 className="summary-title">{summary.title || 'Video Summary'}</h2>

        {topics.length > 0 && (
          <div className="topic-tags">
            {topics.map((topic, i) => (
              <span key={i} className="topic-tag">#{topic}</span>
            ))}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="tabs-bar" style={{ display: 'flex', alignItems: 'center', width: '100%', flexWrap: 'wrap' }}>
        <button onClick={() => setActiveTab('overview')} className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}>
          📋 Study Overview
        </button>
        <button onClick={() => setActiveTab('notes')} className={`tab-btn ${activeTab === 'notes' ? 'active' : ''}`}>
          📝 Textbook Notes
        </button>
        <button onClick={() => setActiveTab('takeaways')} className={`tab-btn ${activeTab === 'takeaways' ? 'active' : ''}`}>
          💡 Key Takeaways
        </button>
        
        <div style={{ display: 'flex', gap: '8px', marginLeft: 'auto', padding: '0.5rem 0' }}>
          <button onClick={handleCopyNotes} className="copy-btn" style={{ marginLeft: 0 }}>
            {copying ? '✓ Copied!' : '📄 Copy'}
          </button>
          <button onClick={handleDownloadNotes} className="copy-btn" style={{ marginLeft: 0 }}>
            📥 Download Notes
          </button>
        </div>
      </div>

      {/* Tab Panels */}
      <div className="tab-content">

        {activeTab === 'overview' && (
          <div className="tab-panel">
            {/* Overview */}
            {summary.overview && (
              <div className="glass-card section-card">
                <h3 className="section-title"><span className="icon">📋</span> Lecture Overview</h3>
                <div className="overview-text">{renderMarkdown(summary.overview)}</div>
              </div>
            )}

            {/* Key Points */}
            {keyPoints.length > 0 && (
              <div className="glass-card section-card">
                <h3 className="section-title"><span className="icon">🔑</span> Core Academic Concepts</h3>
                <ul className="key-points-list">
                  {keyPoints.map((point, i) => (
                    <li key={i} className="key-point-item" style={{ alignItems: 'normal' }}>
                      <span className="kp-num">{i + 1}</span>
                      <div className="kp-text" style={{ flex: 1 }}>{renderMarkdown(point)}</div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {activeTab === 'notes' && (
          <div className="tab-panel">
            {detailedNotes.length > 0 ? (
              detailedNotes.map((section, i) => (
                <div key={i} className="glass-card note-card" style={{ borderLeft: '3px solid var(--purple)' }}>
                  <h4 className="note-heading" style={{ fontSize: '1.05rem', marginBottom: '0.75rem' }}>{section.heading}</h4>
                  <div className="note-content">{renderMarkdown(section.content)}</div>
                </div>
              ))
            ) : (
              <div className="glass-card section-card">
                <p className="overview-text" style={{ textAlign: 'center', opacity: 0.6 }}>
                  No detailed notes were generated for this video.
                </p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'takeaways' && (
          <div className="tab-panel">
            <div className="glass-card section-card">
              <h3 className="section-title"><span className="icon">💡</span> Lecture Takeaways</h3>
              {takeaways.length > 0 ? (
                <div className="takeaways-grid">
                  {takeaways.map((takeaway, i) => (
                    <div key={i} className="takeaway-card">
                      <span className="takeaway-icon">🎓</span>
                      <div className="takeaway-text">{renderMarkdown(takeaway)}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="overview-text" style={{ opacity: 0.6 }}>No takeaways were generated.</p>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
