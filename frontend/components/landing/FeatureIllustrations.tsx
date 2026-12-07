// Six small example illustrations (drawn by Antigravity), one per feature. Examples, not live data.
import type { ReactNode } from 'react';

export const FEATURE_ILLUSTRATIONS: ReactNode[] = [
  <div key={0} aria-hidden className="card-illus">
    <div className="illus-dictation">
              <div className="wave-bar-box">
                <div className="play-dot" aria-hidden="true">
                  <svg width="12" height="14" viewBox="0 0 12 14" fill="none">
                    <path d="M2 1.5L10.5 7L2 12.5V1.5Z" fill="var(--brand)" />
                  </svg>
                </div>
                <svg className="wave-svg" viewBox="0 0 216 32" fill="none" aria-hidden="true">
                  <rect x="2" y="12" width="4" height="8" rx="2" fill="var(--logo-blue)" />
                  <rect x="12" y="6" width="4" height="20" rx="2" fill="var(--logo-blue)" />
                  <rect x="22" y="9" width="4" height="14" rx="2" fill="var(--logo-blue)" />
                  <rect x="32" y="3" width="4" height="26" rx="2" fill="var(--brand)" />
                  <rect x="42" y="8" width="4" height="16" rx="2" fill="var(--logo-blue)" />
                  <rect x="52" y="11" width="4" height="10" rx="2" fill="var(--logo-blue)" />
                  <rect x="62" y="4" width="4" height="24" rx="2" fill="var(--brand)" />
                  <rect x="72" y="7" width="4" height="18" rx="2" fill="var(--logo-blue)" />
                  <rect x="82" y="12" width="4" height="8" rx="2" fill="var(--logo-blue)" />
                  <rect x="92" y="2" width="4" height="28" rx="2" fill="var(--brand)" />
                  <rect x="102" y="7" width="4" height="18" rx="2" fill="var(--logo-blue)" />
                  <rect x="112" y="10" width="4" height="12" rx="2" fill="var(--logo-blue)" />
                  <rect x="122" y="5" width="4" height="22" rx="2" fill="var(--brand)" />
                  <rect x="132" y="9" width="4" height="14" rx="2" fill="var(--border)" />
                  <rect x="142" y="12" width="4" height="8" rx="2" fill="var(--border)" />
                  <rect x="152" y="6" width="4" height="20" rx="2" fill="var(--border)" />
                  <rect x="162" y="10" width="4" height="12" rx="2" fill="var(--border)" />
                  <rect x="172" y="4" width="4" height="24" rx="2" fill="var(--border)" />
                  <rect x="182" y="8" width="4" height="16" rx="2" fill="var(--border)" />
                  <rect x="192" y="11" width="4" height="10" rx="2" fill="var(--border)" />
                  <rect x="202" y="7" width="4" height="18" rx="2" fill="var(--border)" />
                </svg>
              </div>
              <div className="dictation-sentence">
                Where can I find the <span className="word-wrong">quarter</span><span className="word-fixed">quarterly</span> report?
              </div>
            </div>
  </div>,
  <div key={1} aria-hidden className="card-illus">
    <div className="illus-vocab">
              <div className="vocab-top">
                <span className="ai-pill">
                  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M8 1L9.8 6.2L15 8L9.8 9.8L8 15L6.2 9.8L1 8L6.2 6.2L8 1Z" fill="var(--brand)" />
                  </svg>
                  AI tự điền
                </span>
              </div>
              <div className="vocab-word">itinerary</div>
              <div className="vocab-phonetic">/aɪˈtɪnəreri/</div>
              <div className="vocab-divider"></div>
              <div className="vocab-meaning"><span className="vocab-pos">n.</span>lịch trình</div>
            </div>
  </div>,
  <div key={2} aria-hidden className="card-illus">
    <div className="illus-srs">
              <svg className="srs-svg" viewBox="0 0 272 178" fill="none" aria-hidden="true">
                <line x1="16" y1="32" x2="256" y2="32" stroke="var(--border)" strokeWidth="1" />
                <line x1="16" y1="84" x2="256" y2="84" stroke="var(--border)" strokeWidth="1" strokeDasharray="4 4" />
                <line x1="16" y1="142" x2="256" y2="142" stroke="var(--border)" strokeWidth="1" />
                <path d="M24 34 C50 96, 86 126, 130 136" stroke="var(--border)" strokeWidth="2" strokeDasharray="4 4" fill="none" />
                <path d="M24 34 C44 82, 68 106, 94 114 L94 34 C120 68, 148 86, 178 92 L178 34 C208 50, 232 56, 254 58"
                  stroke="var(--brand)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                <line x1="94" y1="34" x2="94" y2="142" stroke="var(--success)" strokeWidth="1.5" strokeDasharray="3 3" />
                <line x1="178" y1="34" x2="178" y2="142" stroke="var(--success)" strokeWidth="1.5" strokeDasharray="3 3" />
                <circle cx="24" cy="34" r="4.5" fill="var(--brand)" />
                <circle cx="94" cy="34" r="5" fill="var(--success)" />
                <circle cx="178" cy="34" r="5" fill="var(--success)" />
                <rect x="62" y="148" width="64" height="22" rx="11" fill="var(--surface-alt)" />
                <text x="94" y="163" textAnchor="middle" fontFamily="Be Vietnam Pro, system-ui, sans-serif" fontSize="11" fontWeight="700" fill="var(--text)">ôn lần 1</text>
                <rect x="146" y="148" width="64" height="22" rx="11" fill="var(--surface-alt)" />
                <text x="178" y="163" textAnchor="middle" fontFamily="Be Vietnam Pro, system-ui, sans-serif" fontSize="11" fontWeight="700" fill="var(--text)">ôn lần 2</text>
              </svg>
            </div>
  </div>,
  <div key={3} aria-hidden className="card-illus">
    <div className="illus-speak">
              <div className="speak-card">
                <div className="speak-sentence">
                  <span className="word-ok">Could</span>
                  <span className="word-ok">I</span>
                  <span className="word-ok">have</span>
                  <span className="word-ok">a</span>
                  <span className="word-ok">window</span>
                  <span className="word-ok">seat,</span>
                  <span className="word-ok">please?</span>
                </div>
              </div>
              <div className="mic-wrap">
                <svg width="26" height="20" viewBox="0 0 26 20" fill="none" aria-hidden="true">
                  <rect x="2" y="7" width="3" height="6" rx="1.5" fill="var(--success)" />
                  <rect x="9" y="3" width="3" height="14" rx="1.5" fill="var(--success)" />
                  <rect x="16" y="5" width="3" height="10" rx="1.5" fill="var(--success)" />
                </svg>
                <div className="mic-btn" aria-hidden="true">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                    <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
                    <path d="M5 11C5 14.866 8.13401 18 12 18C15.866 18 19 14.866 19 11" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                    <line x1="12" y1="18" x2="12" y2="21.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                  </svg>
                </div>
                <svg width="26" height="20" viewBox="0 0 26 20" fill="none" aria-hidden="true">
                  <rect x="7" y="5" width="3" height="10" rx="1.5" fill="var(--success)" />
                  <rect x="14" y="3" width="3" height="14" rx="1.5" fill="var(--success)" />
                  <rect x="21" y="7" width="3" height="6" rx="1.5" fill="var(--success)" />
                </svg>
              </div>
            </div>
  </div>,
  <div key={4} aria-hidden className="card-illus">
    <div className="illus-chat">
              <div className="chat-row ai">
                <div className="chat-bubble">Where are you flying to today?</div>
              </div>
              <div className="chat-row user">
                <div className="chat-bubble"><span className="chat-err">I am go</span> to Singapore.</div>
              </div>
              <div className="chat-fix-bar">
                <span className="fix-old">I am go</span>
                <span className="fix-arrow">→</span>
                <span className="fix-new">I am going</span>
              </div>
            </div>
  </div>,
  <div key={5} aria-hidden className="card-illus">
    <div className="illus-plan">
              <div className="timer-box">
                <svg className="timer-svg" viewBox="0 0 112 112" aria-hidden="true">
                  <circle cx="56" cy="56" r="46" stroke="var(--border)" strokeWidth="8" fill="var(--card-bg)" />
                  <circle cx="56" cy="56" r="46" stroke="var(--brand)" strokeWidth="8" fill="none" strokeLinecap="round" strokeDasharray="289" strokeDashoffset="78" />
                </svg>
                <span className="timer-value">24:10</span>
              </div>
              <div className="todo-list" aria-hidden="true">
                <div className="todo-item done">
                  <span className="todo-check">
                    <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                      <path d="M2.5 6.2L5 8.7L9.5 3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <span className="todo-line-wrap">
                    <span className="todo-bar"></span>
                    <span className="todo-strike"></span>
                  </span>
                </div>
                <div className="todo-item done">
                  <span className="todo-check">
                    <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                      <path d="M2.5 6.2L5 8.7L9.5 3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <span className="todo-line-wrap">
                    <span className="todo-bar"></span>
                    <span className="todo-strike"></span>
                  </span>
                </div>
                <div className="todo-item active">
                  <span className="todo-check"></span>
                  <span className="todo-line-wrap">
                    <span className="todo-bar"></span>
                  </span>
                </div>
              </div>
            </div>
  </div>,
];
