import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { useState, useRef, useCallback, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  LayoutDashboard, CalendarDays, CreditCard, Users, BarChart2,
  Plus, Bell, Search, Settings, LogOut, X, ArrowLeft,
  ImagePlus, Sparkles, Loader2, GripVertical, PenLine,
} from 'lucide-react';
import { eventsApi, uploadApi, aiChatApi } from '../api/endpoints';
import type { EventCategory } from '../types';
import { useAuth } from '../context/AuthContext';

// ── Pill ───────────────────────────────────────────────────────────────────
type PillTone = 'success' | 'warning' | 'danger' | 'info' | 'brand' | 'neutral';
const PILL_STYLES: Record<PillTone, { bg: string; color: string; border: string; dot: string }> = {
  success: { bg: '#ecf6ef', color: '#1a5230', border: '#d2ecd9', dot: '#2f8a4f' },
  warning: { bg: '#fbf3e4', color: '#6e4f0a', border: '#f5e3bf', dot: '#b5851a' },
  danger:  { bg: '#fbecec', color: '#6e1a16', border: '#f6d0d0', dot: '#b4322b' },
  info:    { bg: '#e9f3fa', color: '#1f5e8f', border: '#c7e1f2', dot: '#2a7bb8' },
  brand:   { bg: '#eef4fb', color: '#173f72', border: '#d6e4f4', dot: '#2563a8' },
  neutral: { bg: '#f1f5f9', color: '#334155', border: '#e2e8f0', dot: '#94a3b8' },
};
function Pill({ tone = 'neutral', dot, children }: { tone?: PillTone; dot?: boolean; children: React.ReactNode }) {
  const s = PILL_STYLES[tone];
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      padding: '2px 10px', borderRadius: 999, fontSize: 11, fontWeight: 600, lineHeight: '18px',
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
    }}>
      {dot && <span style={{ width: 6, height: 6, borderRadius: '50%', background: s.dot, flexShrink: 0 }} />}
      {children}
    </span>
  );
}

// ── Form primitives ────────────────────────────────────────────────────────
function FormField({ label, hint, error, children, action }: {
  label: string; hint?: string; error?: string; children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-2)' }}>{label}</span>
        {action}
      </div>
      {children}
      {hint && !error && <span style={{ fontSize: 11, color: 'var(--fg-3)' }}>{hint}</span>}
      {error && <span style={{ fontSize: 11, color: 'var(--red-600)', fontWeight: 500 }}>{error}</span>}
    </div>
  );
}
const INPUT_BASE: React.CSSProperties = {
  height: 36, padding: '0 12px', fontSize: 13,
  border: '1px solid var(--border-2)', borderRadius: 'var(--radius-md)',
  background: '#fff', outline: 'none', fontFamily: 'inherit', color: 'var(--fg-1)', width: '100%',
};
const TEXTAREA_BASE: React.CSSProperties = {
  padding: '9px 12px', fontSize: 13,
  border: '1px solid var(--border-2)', borderRadius: 'var(--radius-md)',
  background: '#fff', outline: 'none', fontFamily: 'inherit', color: 'var(--fg-1)',
  resize: 'vertical', width: '100%',
};
const SELECT_BASE: React.CSSProperties = { ...INPUT_BASE, appearance: 'auto' };

function SectionTitle({ title }: { title: string }) {
  return (
    <h3 style={{
      margin: '0 0 14px', fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
      letterSpacing: '0.08em', color: 'var(--fg-3)', borderBottom: '1px solid var(--border-1)', paddingBottom: 8,
    }}>{title}</h3>
  );
}

// ── Image Dropzone ─────────────────────────────────────────────────────────

interface ImageFile {
  file: File;
  preview: string;
  id: string;
}

function ImageDropzone({
  images,
  onChange,
}: {
  images: ImageFile[];
  onChange: (imgs: ImageFile[]) => void;
}) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const addFiles = useCallback((files: FileList | File[]) => {
    const arr = Array.from(files).filter((f) => f.type.startsWith('image/'));
    const newImages: ImageFile[] = arr.map((file) => ({
      file,
      preview: URL.createObjectURL(file),
      id: Math.random().toString(36).slice(2),
    }));
    onChange([...images, ...newImages].slice(0, 8)); // max 8
  }, [images, onChange]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    addFiles(e.dataTransfer.files);
  }, [addFiles]);

  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = () => setIsDragging(false);

  const removeImage = (id: string) => {
    const img = images.find((i) => i.id === id);
    if (img) URL.revokeObjectURL(img.preview);
    onChange(images.filter((i) => i.id !== id));
  };

  const moveFirst = (id: string) => {
    const idx = images.findIndex((i) => i.id === id);
    if (idx <= 0) return;
    const next = [...images];
    next.unshift(next.splice(idx, 1)[0]);
    onChange(next);
  };

  return (
    <div>
      {/* Drop zone */}
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => inputRef.current?.click()}
        style={{
          border: `2px dashed ${isDragging ? 'var(--primary)' : 'var(--border-2)'}`,
          borderRadius: 'var(--radius-md)',
          background: isDragging ? 'var(--primary-tint)' : 'var(--bg-subtle)',
          padding: '28px 20px',
          textAlign: 'center',
          cursor: 'pointer',
          transition: 'border-color 120ms, background 120ms',
          userSelect: 'none',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <span style={{
            width: 44, height: 44, borderRadius: 'var(--radius-md)',
            background: isDragging ? 'var(--primary)' : 'var(--bg-sunken)',
            color: isDragging ? '#fff' : 'var(--fg-3)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <ImagePlus size={20} strokeWidth={1.5} />
          </span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: isDragging ? 'var(--primary)' : 'var(--fg-1)' }}>
              {isDragging ? 'Drop images here' : 'Drag & drop images, or click to browse'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 4 }}>
              JPG, PNG, WEBP · up to 5 MB each · max 8 images · first image becomes the banner
            </div>
          </div>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          style={{ display: 'none' }}
          onChange={(e) => e.target.files && addFiles(e.target.files)}
        />
      </div>

      {/* Preview grid */}
      {images.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginTop: 12 }}>
          {images.map((img, idx) => (
            <div
              key={img.id}
              style={{
                position: 'relative', borderRadius: 'var(--radius-md)', overflow: 'hidden',
                border: `2px solid ${idx === 0 ? 'var(--primary)' : 'var(--border-1)'}`,
                aspectRatio: '16/10',
                background: '#000',
              }}
            >
              <img
                src={img.preview}
                alt=""
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
              {/* Banner badge */}
              {idx === 0 && (
                <span style={{
                  position: 'absolute', top: 6, left: 6, fontSize: 10, fontWeight: 700,
                  background: 'var(--primary)', color: '#fff', padding: '2px 7px',
                  borderRadius: 999, letterSpacing: '0.04em', textTransform: 'uppercase',
                }}>
                  Banner
                </span>
              )}
              {/* Actions overlay */}
              <div style={{
                position: 'absolute', inset: 0, background: 'rgba(0,0,0,0)', display: 'flex',
                alignItems: 'flex-end', justifyContent: 'space-between', padding: 6,
                opacity: 0, transition: 'opacity 120ms',
              }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.background = 'rgba(0,0,0,0.42)'; (e.currentTarget as HTMLDivElement).style.opacity = '1'; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.background = 'rgba(0,0,0,0)'; (e.currentTarget as HTMLDivElement).style.opacity = '0'; }}
              >
                {idx > 0 && (
                  <button
                    type="button"
                    title="Set as banner"
                    onClick={(e) => { e.stopPropagation(); moveFirst(img.id); }}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 4, padding: '3px 7px',
                      fontSize: 10, fontWeight: 600, background: 'rgba(255,255,255,0.9)',
                      color: 'var(--fg-1)', border: 'none', borderRadius: 4, cursor: 'pointer',
                    }}
                  >
                    <GripVertical size={10} /> Set banner
                  </button>
                )}
                <button
                  type="button"
                  title="Remove"
                  onClick={(e) => { e.stopPropagation(); removeImage(img.id); }}
                  style={{
                    marginLeft: 'auto', width: 24, height: 24, display: 'flex', alignItems: 'center',
                    justifyContent: 'center', background: 'rgba(255,255,255,0.9)', border: 'none',
                    borderRadius: 4, cursor: 'pointer', color: 'var(--red-600)',
                  }}
                >
                  <X size={12} />
                </button>
              </div>
            </div>
          ))}

          {/* Add more slot */}
          {images.length < 8 && (
            <div
              onClick={() => inputRef.current?.click()}
              style={{
                aspectRatio: '16/10', border: '2px dashed var(--border-2)',
                borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center',
                justifyContent: 'center', cursor: 'pointer', color: 'var(--fg-3)',
                background: 'var(--bg-subtle)', transition: 'border-color 120ms',
              }}
            >
              <div style={{ textAlign: 'center', fontSize: 11 }}>
                <Plus size={18} style={{ margin: '0 auto 4px', display: 'block' }} />
                Add more
              </div>
            </div>
          )}
        </div>
      )}
      {images.length > 0 && (
        <div style={{ fontSize: 11, color: 'var(--fg-3)', marginTop: 6 }}>
          {images.length} image{images.length !== 1 ? 's' : ''} selected · hover a thumbnail to set as banner or remove
        </div>
      )}
    </div>
  );
}

// ── AI Image Generation Modal ──────────────────────────────────────────────

interface AiImageModalProps {
  title: string;
  category: string;
  venue: string;
  city: string;
  startAt: string;
  description: string;
  existing: ImageFile[];
  onClose: () => void;
  onAdd: (merged: ImageFile[]) => void;
  /** When supplied the LLM rewrites this raw text for SD-Turbo instead of
   *  deriving the scene automatically from the event fields. */
  customPrompt?: string;
}

function AiImageModal({ title, category, venue, city, startAt, description, existing, onClose, onAdd, customPrompt }: AiImageModalProps) {
  const [loading, setLoading] = useState(true);
  const [b64Images, setB64Images] = useState<string[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const generate = useCallback(async () => {
    setLoading(true);
    setError(null);
    setB64Images([]);
    setSelected(new Set());
    try {
      const result = await aiChatApi.generateEventImages({
        title,
        category,
        venue,
        city,
        start_at:      startAt,
        description,
        count:         4,
        custom_prompt: customPrompt,
      });
      setB64Images(result.images);
      setSelected(new Set(result.images.map((_, i) => i))); // select all by default
    } catch {
      setError(
        'Image generation failed. Make sure the AI backend is running and diffusers is installed.\n' +
        'Install:  pip install "diffusers>=0.30" "accelerate>=0.30" Pillow',
      );
    } finally {
      setLoading(false);
    }
  }, [title, category, venue, city, startAt, description, customPrompt]);

  useEffect(() => { void generate(); }, [generate]);

  const toggle = (idx: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(idx) ? next.delete(idx) : next.add(idx);
      return next;
    });

  const handleAdd = async () => {
    const newFiles: ImageFile[] = [];
    for (const idx of Array.from(selected).sort((a, b) => a - b)) {
      const b64 = b64Images[idx];
      if (!b64) continue;
      const dataUrl = `data:image/jpeg;base64,${b64}`;
      try {
        const blob = await fetch(dataUrl).then((r) => r.blob());
        const file = new File([blob], `ai-event-${idx + 1}.jpg`, { type: 'image/jpeg' });
        newFiles.push({ file, preview: dataUrl, id: Math.random().toString(36).slice(2) });
      } catch { /* skip broken frame */ }
    }
    onAdd([...existing, ...newFiles].slice(0, 8));
  };

  const SKEL_BG = 'linear-gradient(100deg, #f1f5f9 30%, #e2e8f0 50%, #f1f5f9 70%)';

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(5px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
    }}>
      <div style={{
        background: '#fff', borderRadius: 'var(--radius-lg)', width: '100%', maxWidth: 700,
        boxShadow: '0 32px 64px rgba(0,0,0,0.45)', overflow: 'hidden',
        display: 'flex', flexDirection: 'column', maxHeight: '90vh',
      }}>
        {/* Header */}
        <div style={{
          padding: '18px 22px', borderBottom: '1px solid var(--border-1)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0,
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{
                width: 30, height: 30, borderRadius: 8, background: 'var(--primary-tint)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {customPrompt
                  ? <PenLine size={15} style={{ color: 'var(--primary)' }} />
                  : <Sparkles size={15} style={{ color: 'var(--primary)' }} />
                }
              </span>
              <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--fg-1)' }}>
                {customPrompt ? 'Custom Prompt Generator' : 'AI Image Generator'}
              </span>
            </div>
            <p style={{ margin: '4px 0 0 38px', fontSize: 12, color: 'var(--fg-3)' }}>
              {customPrompt
                ? <><em>"{customPrompt.length > 60 ? customPrompt.slice(0, 60) + '…' : customPrompt}"</em> — AI is rewriting &amp; rendering</>
                : <>Generating 4 images for <em>{title || 'your event'}</em></>
              }
              {loading && <span> · this may take up to 2 minutes on CPU…</span>}
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              width: 30, height: 30, borderRadius: '50%', display: 'flex',
              alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              background: 'var(--bg-subtle)', border: 'none', cursor: 'pointer', color: 'var(--fg-2)',
            }}
          >
            <X size={15} />
          </button>
        </div>

        {/* Grid */}
        <div style={{ padding: 22, overflowY: 'auto', flex: 1 }}>
          {error ? (
            <div style={{
              padding: '18px 20px', background: '#fbecec', border: '1px solid #f6d0d0',
              borderRadius: 'var(--radius-md)', color: '#6e1a16', fontSize: 13, lineHeight: 1.6,
              whiteSpace: 'pre-line',
            }}>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>Generation failed</div>
              {error}
              <div>
                <button
                  onClick={generate}
                  style={{
                    marginTop: 12, fontSize: 12, fontWeight: 600, padding: '6px 16px',
                    background: 'var(--primary)', color: '#fff', border: 'none',
                    borderRadius: 'var(--radius-md)', cursor: 'pointer', fontFamily: 'inherit',
                  }}
                >
                  Try again
                </button>
              </div>
            </div>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {loading
                  ? Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} style={{
                        aspectRatio: '4/3', borderRadius: 'var(--radius-md)',
                        background: SKEL_BG, backgroundSize: '200% 100%',
                        display: 'flex', flexDirection: 'column',
                        alignItems: 'center', justifyContent: 'center', gap: 10,
                      }}>
                        <Loader2 size={24} style={{ color: '#94a3b8', animation: 'spin 0.9s linear infinite' }} />
                        <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 500 }}>
                          Generating image {i + 1}…
                        </span>
                      </div>
                    ))
                  : b64Images.map((b64, idx) => {
                      const isOn = selected.has(idx);
                      return (
                        <div
                          key={idx}
                          onClick={() => toggle(idx)}
                          style={{
                            position: 'relative', aspectRatio: '4/3',
                            borderRadius: 'var(--radius-md)', overflow: 'hidden',
                            cursor: 'pointer',
                            border: `3px solid ${isOn ? 'var(--primary)' : 'transparent'}`,
                            boxShadow: isOn ? '0 0 0 3px var(--primary-tint)' : '0 0 0 1px var(--border-1)',
                            transition: 'border-color 140ms, box-shadow 140ms',
                          }}
                        >
                          <img
                            src={`data:image/jpeg;base64,${b64}`}
                            alt={`AI generated ${idx + 1}`}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          />
                          {/* Tint overlay when selected */}
                          <div style={{
                            position: 'absolute', inset: 0,
                            background: isOn ? 'rgba(37,99,168,0.12)' : 'transparent',
                            transition: 'background 140ms',
                            pointerEvents: 'none',
                          }} />
                          {/* Checkbox */}
                          <div style={{
                            position: 'absolute', top: 8, right: 8,
                            width: 22, height: 22, borderRadius: 5,
                            background: isOn ? 'var(--primary)' : 'rgba(255,255,255,0.85)',
                            border: `2px solid ${isOn ? 'var(--primary)' : 'rgba(0,0,0,0.25)'}`,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.25)',
                            transition: 'all 140ms',
                            pointerEvents: 'none',
                          }}>
                            {isOn && (
                              <svg width="12" height="10" viewBox="0 0 12 10" fill="none">
                                <path d="M1.5 5L4.5 8L10.5 2" stroke="#fff" strokeWidth="2.2"
                                  strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            )}
                          </div>
                          {/* Image index badge */}
                          <div style={{
                            position: 'absolute', bottom: 7, left: 8,
                            fontSize: 10, fontWeight: 700, color: '#fff',
                            background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)',
                            padding: '2px 8px', borderRadius: 999, pointerEvents: 'none',
                          }}>
                            {idx + 1}
                          </div>
                        </div>
                      );
                    })
                }
              </div>
              {!loading && b64Images.length > 0 && (
                <p style={{ margin: '12px 0 0', fontSize: 12, color: 'var(--fg-3)', textAlign: 'center' }}>
                  Click to select · {selected.size} of {b64Images.length} images selected
                </p>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        {!error && (
          <div style={{
            padding: '14px 22px', borderTop: '1px solid var(--border-1)',
            background: 'var(--bg-subtle)', flexShrink: 0,
            display: 'flex', alignItems: 'center', gap: 10,
          }}>
            <button
              onClick={generate}
              disabled={loading}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '8px 16px', fontSize: 12, fontWeight: 600,
                border: '1px solid var(--border-2)', background: '#fff',
                borderRadius: 'var(--radius-md)', cursor: loading ? 'not-allowed' : 'pointer',
                color: 'var(--fg-2)', opacity: loading ? 0.55 : 1, fontFamily: 'inherit',
                transition: 'opacity 150ms',
              }}
            >
              {loading
                ? <><Loader2 size={12} style={{ animation: 'spin 0.9s linear infinite' }} /> Generating…</>
                : <><Sparkles size={12} /> Regenerate</>
              }
            </button>

            <div style={{ flex: 1 }} />

            <button
              onClick={onClose}
              style={{
                padding: '8px 16px', fontSize: 12, fontWeight: 500,
                border: '1px solid var(--border-2)', background: '#fff',
                borderRadius: 'var(--radius-md)', cursor: 'pointer',
                color: 'var(--fg-2)', fontFamily: 'inherit',
              }}
            >
              Cancel
            </button>

            <button
              onClick={handleAdd}
              disabled={loading || selected.size === 0}
              style={{
                padding: '8px 22px', fontSize: 12, fontWeight: 600,
                border: 'none', background: 'var(--primary)', color: '#fff',
                borderRadius: 'var(--radius-md)',
                cursor: loading || selected.size === 0 ? 'not-allowed' : 'pointer',
                opacity: loading || selected.size === 0 ? 0.5 : 1,
                fontFamily: 'inherit', transition: 'opacity 150ms',
              }}
            >
              Add {selected.size > 0 ? `${selected.size} ` : ''}
              image{selected.size !== 1 ? 's' : ''}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Custom Prompt Modal ────────────────────────────────────────────────────

interface PromptInputModalProps {
  onClose: () => void;
  onGenerate: (prompt: string) => void;
}

function PromptInputModal({ onClose, onGenerate }: PromptInputModalProps) {
  const [prompt, setPrompt] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-focus on mount
  useEffect(() => { textareaRef.current?.focus(); }, []);

  const handleSubmit = () => {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    onGenerate(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleSubmit();
    if (e.key === 'Escape') onClose();
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1010,
      background: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(5px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
    }}>
      <div style={{
        background: '#fff', borderRadius: 'var(--radius-lg)', width: '100%', maxWidth: 520,
        boxShadow: '0 32px 64px rgba(0,0,0,0.45)', overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{
          padding: '18px 22px 16px', borderBottom: '1px solid var(--border-1)',
          display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{
                width: 30, height: 30, borderRadius: 8, background: '#f0fdf4',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <PenLine size={15} style={{ color: '#16a34a' }} />
              </span>
              <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--fg-1)' }}>Custom Prompt</span>
            </div>
            <p style={{ margin: '5px 0 0 38px', fontSize: 12, color: 'var(--fg-3)', lineHeight: 1.5 }}>
              Describe the image you want. The AI will enhance your prompt for best results.
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              width: 30, height: 30, borderRadius: '50%', display: 'flex', flexShrink: 0,
              alignItems: 'center', justifyContent: 'center',
              background: 'var(--bg-subtle)', border: 'none', cursor: 'pointer', color: 'var(--fg-2)',
            }}
          >
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '20px 22px' }}>
          <textarea
            ref={textareaRef}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              'e.g. "neon-lit concert crowd with confetti and stage lights"\n' +
              'or  "sunset beach with tiki torches and a live band"\n' +
              'or  "sleek corporate auditorium with dramatic spotlights"'
            }
            rows={5}
            style={{
              ...TEXTAREA_BASE,
              resize: 'none',
              fontSize: 13,
              lineHeight: 1.6,
              borderColor: prompt.trim() ? 'var(--primary)' : 'var(--border-2)',
              outline: 'none',
            }}
          />
          {/* Tips row */}
          <div style={{
            marginTop: 10, padding: '8px 12px',
            background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)',
            fontSize: 11, color: 'var(--fg-3)', lineHeight: 1.6,
          }}>
            <span style={{ fontWeight: 600, color: 'var(--fg-2)' }}>Tips: </span>
            describe the setting, mood and lighting · the AI removes any text/logos ·
            {' '}event info (title, date, venue) is always overlaid on the poster
          </div>
        </div>

        {/* Footer */}
        <div style={{
          padding: '12px 22px 18px', display: 'flex',
          alignItems: 'center', gap: 10, justifyContent: 'flex-end',
        }}>
          <button
            onClick={onClose}
            style={{
              padding: '8px 16px', fontSize: 12, fontWeight: 500,
              border: '1px solid var(--border-2)', background: '#fff',
              borderRadius: 'var(--radius-md)', cursor: 'pointer',
              color: 'var(--fg-2)', fontFamily: 'inherit',
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!prompt.trim()}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              padding: '8px 20px', fontSize: 12, fontWeight: 600,
              border: 'none', background: '#16a34a', color: '#fff',
              borderRadius: 'var(--radius-md)', fontFamily: 'inherit',
              cursor: !prompt.trim() ? 'not-allowed' : 'pointer',
              opacity: !prompt.trim() ? 0.5 : 1, transition: 'opacity 150ms',
            }}
          >
            <Sparkles size={12} /> Generate Images
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Schema ─────────────────────────────────────────────────────────────────
const CATEGORIES = ['MUSIC','SPORTS','CONFERENCE','THEATRE','FESTIVAL','COMEDY','WORKSHOP','OTHER'] as const satisfies readonly EventCategory[];
const CITIES = ['Mumbai','Bengaluru','Delhi','Pune','Kolkata','Chennai','Hyderabad','Ahmedabad','Jaipur','Other'];

const ticketTypeSchema = z.object({
  name: z.string().min(1, 'Required'),
  description: z.string().optional(),
  priceRupees: z.coerce.number().int().min(0),
});
const schema = z.object({
  title:       z.string().min(3),
  description: z.string().min(10),
  category:    z.enum(CATEGORIES),
  venue:       z.string().min(2),
  addressLine: z.string().optional(),
  city:        z.string().min(2),
  state:       z.string().optional(),
  country:     z.string().length(2).default('IN'),
  latitude:    z.coerce.number().optional(),
  longitude:   z.coerce.number().optional(),
  startAt:     z.string().min(1),
  endAt:       z.string().min(1),
  capacity:    z.coerce.number().int().positive(),
  publish:     z.boolean().default(true),
  ticketTypes: z.array(ticketTypeSchema).min(1).max(10),
}).refine((v) => new Date(v.endAt) > new Date(v.startAt), {
  path: ['endAt'], message: 'End must be after start',
});

type FormValues = z.infer<typeof schema>;

// ── Page ───────────────────────────────────────────────────────────────────
export default function CreateEventPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [imageFiles, setImageFiles] = useState<ImageFile[]>([]);
  const [serverError, setServerError] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [showAiImageModal, setShowAiImageModal] = useState(false);
  const [showPromptModal, setShowPromptModal] = useState(false);
  const [pendingCustomPrompt, setPendingCustomPrompt] = useState<string | undefined>(undefined);

  const initials = user?.name
    ? user.name.split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()
    : 'ORG';

  const { register, control, handleSubmit, watch, setValue, formState: { errors, isSubmitting } } =
    useForm<FormValues>({
      resolver: zodResolver(schema),
      defaultValues: {
        country: 'IN',
        publish: true,
        ticketTypes: [{ name: 'General Admission', description: '', priceRupees: 999 }],
      },
    });

  const { fields, append, remove } = useFieldArray({ control, name: 'ticketTypes' });
  const watchPublish = watch('publish');
  const watchTitle = watch('title');
  const ticketTypes = watch('ticketTypes');
  const minPrice = ticketTypes.length > 0 ? Math.min(...ticketTypes.map((t) => t.priceRupees ?? 0)) : 0;

  // ── AI description handler ────────────────────────────────────────────────
  const handleAiDescription = async () => {
    const values = watch();
    const title = values.title?.trim();
    if (!title || title.length < 3) {
      setAiError('Enter a title first so AI can write a relevant description.');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const text = await aiChatApi.generateDescription({
        title,
        category: values.category ?? '',
        startAt: values.startAt,
        city: values.city,
        venue: values.venue,
      });
      if (text) {
        setValue('description', text, { shouldValidate: true });
      }
    } catch {
      setAiError('AI description failed. Try again or write it manually.');
    } finally {
      setAiLoading(false);
    }
  };

  // ── Submit ────────────────────────────────────────────────────────────────
  const createMut = useMutation({
    mutationFn: async (values: FormValues) => {
      const created = await eventsApi.create({
        title: values.title,
        description: values.description,
        category: values.category,
        venue: values.venue,
        addressLine: values.addressLine,
        city: values.city,
        state: values.state,
        country: values.country,
        latitude: values.latitude,
        longitude: values.longitude,
        startAt: new Date(values.startAt).toISOString(),
        endAt: new Date(values.endAt).toISOString(),
        capacity: values.capacity,
        ticketTypes: values.ticketTypes.map((tt) => ({
          name: tt.name,
          description: tt.description,
          priceCents: Math.round(tt.priceRupees * 100),
        })),
        status: values.publish ? 'PUBLISHED' : 'DRAFT',
      });
      // Upload images sequentially (first = banner)
      for (const imgFile of imageFiles) {
        try {
          await uploadApi.eventImage(created.id, imgFile.file);
        } catch { /* silent per-image failure */ }
      }
      return created;
    },
    onSuccess: () => navigate('/organizer'),
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { error?: { message?: string } } } };
      setServerError(e.response?.data?.error?.message ?? 'Failed to create event');
    },
  });

  // ── Sidebar nav items ─────────────────────────────────────────────────────
  const NAV_ITEMS = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={16} strokeWidth={1.75} /> },
    { id: 'events',    label: 'Events',    icon: <CalendarDays    size={16} strokeWidth={1.75} /> },
    { id: 'sales',     label: 'Sales',     icon: <CreditCard      size={16} strokeWidth={1.75} /> },
    { id: 'attendees', label: 'Attendees', icon: <Users           size={16} strokeWidth={1.75} /> },
    { id: 'reports',   label: 'Reports',   icon: <BarChart2       size={16} strokeWidth={1.75} /> },
  ];

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', minHeight: '100vh', background: 'var(--bg-app)' }}>

      {/* ── Sidebar ── */}
      <aside style={{
        background: '#0f172a', color: '#94a3b8',
        position: 'sticky', top: 0, height: '100vh',
        display: 'flex', flexDirection: 'column', overflowY: 'auto',
      }}>
        <div style={{
          padding: '18px 20px', display: 'flex', alignItems: 'center', gap: 10,
          borderBottom: '1px solid rgba(255,255,255,0.07)', flexShrink: 0,
        }}>
          <div style={{
            width: 28, height: 28, borderRadius: 8, background: 'var(--primary)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontSize: 13, fontWeight: 800, flexShrink: 0,
          }}>EH</div>
          <div>
            <div style={{ color: '#fff', fontSize: 14, fontWeight: 700 }}>EventHub</div>
            <div style={{ fontSize: 10, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600 }}>Console</div>
          </div>
        </div>
        <nav style={{ padding: '12px 8px', flex: 1 }}>
          {NAV_ITEMS.map((item) => (
            <button key={item.id} onClick={() => navigate('/organizer')} style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', width: '100%',
              background: 'transparent', color: '#94a3b8',
              border: 'none', borderRadius: 'var(--radius-md)', cursor: 'pointer',
              fontSize: 13, fontFamily: 'inherit', fontWeight: 500, textAlign: 'left', marginBottom: 2,
            }}>
              {item.icon}{item.label}
            </button>
          ))}
        </nav>
        <div style={{ padding: '12px', borderTop: '1px solid rgba(255,255,255,0.07)', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: 'rgba(255,255,255,0.04)', borderRadius: 'var(--radius-md)' }}>
            <span style={{ width: 30, height: 30, borderRadius: '50%', background: 'var(--primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
              {initials}
            </span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 12, color: '#fff', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.name ?? 'Organizer'}</div>
              <div style={{ fontSize: 10, color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.email}</div>
            </div>
            <button onClick={() => { logout(); navigate('/'); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', display: 'flex' }}>
              <LogOut size={14} strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main ── */}
      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* Topbar */}
        <header style={{
          position: 'sticky', top: 0, zIndex: 20,
          background: 'rgba(255,255,255,0.92)', backdropFilter: 'blur(8px)',
          borderBottom: '1px solid var(--border-1)', padding: '0 28px', height: 56,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <div style={{ position: 'relative', width: 340 }}>
            <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--fg-4)' }} />
            <input placeholder="Search events, orders, attendees…" style={{ width: '100%', height: 34, padding: '0 10px 0 32px', fontSize: 13, border: '1px solid var(--border-2)', borderRadius: 'var(--radius-md)', outline: 'none', background: 'var(--bg-app)', fontFamily: 'inherit', color: 'var(--fg-1)' }} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Pill tone="success" dot>All systems operational</Pill>
            <button style={{ width: 34, height: 34, borderRadius: 'var(--radius-md)', background: 'transparent', border: '1px solid var(--border-1)', color: 'var(--fg-2)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Bell size={15} strokeWidth={1.75} />
            </button>
            <button style={{ width: 34, height: 34, borderRadius: 'var(--radius-md)', background: 'transparent', border: '1px solid var(--border-1)', color: 'var(--fg-2)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Settings size={15} strokeWidth={1.75} />
            </button>
          </div>
        </header>

        {/* Content */}
        <main style={{ padding: 28, flex: 1, overflowY: 'auto' }}>
          <div style={{ maxWidth: 920 }}>
            {/* Page header */}
            <div style={{ marginBottom: 24 }}>
              <button onClick={() => navigate('/organizer')} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 12, fontSize: 12, color: 'var(--fg-3)', background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontFamily: 'inherit' }}>
                <ArrowLeft size={13} /> Back to dashboard
              </button>
              <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fg-3)', display: 'block', marginBottom: 2 }}>Events · New</span>
              <h1 style={{ margin: '2px 0 4px', fontSize: 24, fontWeight: 600, color: 'var(--fg-1)', letterSpacing: '-0.01em' }}>Create a new event</h1>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--fg-3)' }}>Listings appear on the storefront within 2 minutes of publishing.</p>
            </div>

            <form onSubmit={handleSubmit((v) => createMut.mutate(v))} noValidate>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: 18, alignItems: 'start' }}>

                {/* ── Left: main form ── */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

                  {/* Basics */}
                  <div style={{ background: '#fff', border: '1px solid var(--border-1)', borderRadius: 'var(--radius-md)', padding: '22px 24px' }}>
                    <SectionTitle title="Basics" />
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                      <FormField label="Event title" hint="Shown to buyers — keep under 60 characters." error={errors.title?.message}>
                        <input style={INPUT_BASE} placeholder="Summer Music Fest 2026" {...register('title')} />
                      </FormField>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <FormField label="Category" error={errors.category?.message}>
                          <select style={SELECT_BASE} {...register('category')}>
                            <option value="">Select category…</option>
                            {CATEGORIES.map((c) => (
                              <option key={c} value={c}>{c.charAt(0) + c.slice(1).toLowerCase()}</option>
                            ))}
                          </select>
                        </FormField>
                        <FormField label="Capacity" error={errors.capacity?.message}>
                          <input type="number" style={INPUT_BASE} placeholder="500" {...register('capacity')} />
                        </FormField>
                      </div>

                      {/* Description with AI button */}
                      <FormField
                        label="Short description"
                        hint="Appears under the title in search results."
                        error={errors.description?.message}
                        action={
                          <button
                            type="button"
                            onClick={handleAiDescription}
                            disabled={aiLoading}
                            style={{
                              display: 'inline-flex', alignItems: 'center', gap: 5,
                              padding: '3px 10px', fontSize: 11, fontWeight: 600,
                              borderRadius: 999, cursor: aiLoading ? 'not-allowed' : 'pointer',
                              border: '1px solid var(--primary)', background: 'var(--primary-tint)',
                              color: 'var(--primary)', fontFamily: 'inherit',
                              opacity: aiLoading ? 0.7 : 1, transition: 'all 120ms',
                            }}
                          >
                            {aiLoading
                              ? <><Loader2 size={11} style={{ animation: 'spin 0.8s linear infinite' }} /> Generating…</>
                              : <><Sparkles size={11} /> Use AI</>
                            }
                          </button>
                        }
                      >
                        <textarea
                          rows={4}
                          style={TEXTAREA_BASE}
                          placeholder="What's this event about? Or click 'Use AI' to generate from your title."
                          {...register('description')}
                        />
                      </FormField>
                      {aiError && (
                        <div style={{ fontSize: 11, color: 'var(--red-600)', background: '#fbecec', padding: '6px 10px', borderRadius: 'var(--radius-md)', border: '1px solid #f6d0d0' }}>
                          {aiError}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Schedule & venue */}
                  <div style={{ background: '#fff', border: '1px solid var(--border-1)', borderRadius: 'var(--radius-md)', padding: '22px 24px' }}>
                    <SectionTitle title="Schedule & venue" />
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <FormField label="Starts at" error={errors.startAt?.message}>
                          <input type="datetime-local" style={INPUT_BASE} {...register('startAt')} />
                        </FormField>
                        <FormField label="Ends at" error={errors.endAt?.message}>
                          <input type="datetime-local" style={INPUT_BASE} {...register('endAt')} />
                        </FormField>
                      </div>
                      <FormField label="Venue name" error={errors.venue?.message}>
                        <input style={INPUT_BASE} placeholder="Marina Grounds" {...register('venue')} />
                      </FormField>
                      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
                        <FormField label="Address line">
                          <input style={INPUT_BASE} placeholder="Street, landmark, block number" {...register('addressLine')} />
                        </FormField>
                        <FormField label="City" error={errors.city?.message}>
                          <select style={SELECT_BASE} {...register('city')}>
                            <option value="">Select city…</option>
                            {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </FormField>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                        <FormField label="State">
                          <input style={INPUT_BASE} placeholder="Tamil Nadu" {...register('state')} />
                        </FormField>
                        <FormField label="Latitude">
                          <input style={INPUT_BASE} placeholder="13.0827" {...register('latitude')} />
                        </FormField>
                        <FormField label="Longitude">
                          <input style={INPUT_BASE} placeholder="80.2707" {...register('longitude')} />
                        </FormField>
                      </div>
                    </div>
                  </div>

                  {/* Images */}
                  <div style={{ background: '#fff', border: '1px solid var(--border-1)', borderRadius: 'var(--radius-md)', padding: '22px 24px' }}>
                    {/* Section header with AI generate button */}
                    <div style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      marginBottom: 14, borderBottom: '1px solid var(--border-1)', paddingBottom: 8,
                    }}>
                      <h3 style={{
                        margin: 0, fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
                        letterSpacing: '0.08em', color: 'var(--fg-3)',
                      }}>
                        Images
                      </h3>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {/* Auto-generate from event details */}
                        <button
                          type="button"
                          onClick={() => { setPendingCustomPrompt(undefined); setShowAiImageModal(true); }}
                          disabled={!watchTitle || watchTitle.trim().length < 3}
                          title={!watchTitle || watchTitle.trim().length < 3 ? 'Enter an event title first' : 'Auto-generate images from event details'}
                          style={{
                            display: 'inline-flex', alignItems: 'center', gap: 5,
                            padding: '4px 12px', fontSize: 11, fontWeight: 600,
                            borderRadius: 999, cursor: (!watchTitle || watchTitle.trim().length < 3) ? 'not-allowed' : 'pointer',
                            border: '1px solid var(--primary)', background: 'var(--primary-tint)',
                            color: 'var(--primary)', fontFamily: 'inherit',
                            opacity: (!watchTitle || watchTitle.trim().length < 3) ? 0.45 : 1,
                            transition: 'opacity 120ms',
                          }}
                        >
                          <Sparkles size={11} /> Generate with AI
                        </button>

                        {/* Custom prompt */}
                        <button
                          type="button"
                          onClick={() => setShowPromptModal(true)}
                          title="Write your own prompt — AI will enhance it and generate images"
                          style={{
                            display: 'inline-flex', alignItems: 'center', gap: 5,
                            padding: '4px 12px', fontSize: 11, fontWeight: 600,
                            borderRadius: 999, cursor: 'pointer',
                            border: '1px solid #16a34a', background: '#f0fdf4',
                            color: '#16a34a', fontFamily: 'inherit',
                            transition: 'opacity 120ms',
                          }}
                        >
                          <PenLine size={11} /> Custom Prompt
                        </button>
                      </div>
                    </div>
                    <ImageDropzone images={imageFiles} onChange={setImageFiles} />
                  </div>

                  {/* Ticketing */}
                  <div style={{ background: '#fff', border: '1px solid var(--border-1)', borderRadius: 'var(--radius-md)', padding: '22px 24px' }}>
                    <SectionTitle title="Ticketing" />
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {/* Header row */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 0.7fr 32px', gap: 8, padding: '0 12px' }}>
                        {['Name', 'Price (₹)', 'Conditions / details', ''].map((h) => (
                          <span key={h} style={{ fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fg-3)' }}>{h}</span>
                        ))}
                      </div>
                      {fields.map((field, index) => (
                        <div key={field.id} style={{
                          display: 'grid', gridTemplateColumns: '1.5fr 1fr 0.7fr 32px', gap: 8, padding: '10px 12px',
                          border: '1px solid var(--border-1)', borderRadius: 'var(--radius-md)', background: 'var(--bg-subtle)',
                        }}>
                          <input style={{ ...INPUT_BASE, height: 32, background: '#fff' }} placeholder="e.g. Early bird" {...register(`ticketTypes.${index}.name`)} />
                          <div style={{ position: 'relative' }}>
                            <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', fontSize: 12, color: 'var(--fg-3)', pointerEvents: 'none' }}>₹</span>
                            <input type="number" min={0} style={{ ...INPUT_BASE, height: 32, background: '#fff', paddingLeft: 22, fontVariantNumeric: 'tabular-nums' }} placeholder="999" {...register(`ticketTypes.${index}.priceRupees`)} />
                          </div>
                          <input style={{ ...INPUT_BASE, height: 32, background: '#fff' }} placeholder="Front row, drinks included…" {...register(`ticketTypes.${index}.description`)} />
                          {fields.length > 1 ? (
                            <button type="button" onClick={() => remove(index)} style={{ width: 32, height: 32, border: '1px solid var(--border-2)', borderRadius: 'var(--radius-sm)', background: '#fff', color: 'var(--fg-3)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <X size={13} />
                            </button>
                          ) : <div />}
                        </div>
                      ))}
                      {errors.ticketTypes && typeof errors.ticketTypes.message === 'string' && (
                        <span style={{ fontSize: 11, color: 'var(--red-600)' }}>{errors.ticketTypes.message}</span>
                      )}
                      <button type="button" onClick={() => append({ name: '', description: '', priceRupees: 0 })} disabled={fields.length >= 10} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, alignSelf: 'flex-start', padding: '8px 14px', fontSize: 12, fontWeight: 500, marginTop: 4, background: 'transparent', color: 'var(--primary)', border: '1px dashed var(--border-3)', borderRadius: 'var(--radius-md)', cursor: 'pointer', fontFamily: 'inherit' }}>
                        <Plus size={13} /> Add ticket type
                      </button>
                      {ticketTypes.length > 0 && (
                        <div style={{ fontSize: 12, color: 'var(--fg-3)', marginTop: 4 }}>
                          Starting from <span style={{ fontWeight: 600, color: 'var(--fg-1)' }}>₹ {minPrice.toLocaleString('en-IN')}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* ── Right rail ── */}
                <aside style={{ display: 'flex', flexDirection: 'column', gap: 14, position: 'sticky', top: 72 }}>

                  {/* Publishing */}
                  <div style={{ background: '#fff', border: '1px solid var(--border-1)', borderRadius: 'var(--radius-md)', padding: '16px 18px' }}>
                    <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fg-3)' }}>Publishing</span>
                    <p style={{ margin: '10px 0 14px', fontSize: 12, color: 'var(--fg-2)', lineHeight: 1.6 }}>
                      Draft listings are only visible to your team. Publish to start selling — you can unlist any time.
                    </p>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, cursor: 'pointer' }}>
                      <input type="checkbox" {...register('publish')} style={{ width: 14, height: 14, accentColor: 'var(--primary)', cursor: 'pointer' }} />
                      <span style={{ fontSize: 12, color: 'var(--fg-2)' }}>{watchPublish ? 'Publish immediately' : 'Save as draft'}</span>
                    </label>
                    {serverError && (
                      <div style={{ marginBottom: 12, padding: '8px 12px', fontSize: 12, background: '#fbecec', color: '#6e1a16', border: '1px solid #f6d0d0', borderRadius: 'var(--radius-md)' }}>
                        {serverError}
                      </div>
                    )}
                    <button type="submit" disabled={isSubmitting || createMut.isPending} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, width: '100%', height: 36, fontSize: 13, fontWeight: 600, borderRadius: 'var(--radius-md)', border: 'none', background: watchPublish ? 'var(--primary)' : 'var(--fg-2)', color: '#fff', cursor: isSubmitting || createMut.isPending ? 'not-allowed' : 'pointer', opacity: isSubmitting || createMut.isPending ? 0.7 : 1, fontFamily: 'inherit' }}>
                      {isSubmitting || createMut.isPending
                        ? <><Loader2 size={13} style={{ animation: 'spin 0.8s linear infinite' }} /> Creating…</>
                        : watchPublish ? 'Publish event' : 'Save draft'
                      }
                    </button>
                    <button type="button" onClick={() => navigate('/organizer')} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', marginTop: 8, height: 34, fontSize: 13, fontWeight: 500, borderRadius: 'var(--radius-md)', border: '1px solid var(--border-2)', background: '#fff', color: 'var(--fg-2)', cursor: 'pointer', fontFamily: 'inherit' }}>
                      Cancel
                    </button>
                  </div>

                  {/* Images summary */}
                  {imageFiles.length > 0 && (
                    <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-1)', borderRadius: 'var(--radius-md)', padding: '12px 14px' }}>
                      <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fg-3)', marginBottom: 8 }}>Images</div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {imageFiles.slice(0, 4).map((img, i) => (
                          <img key={img.id} src={img.preview} alt="" style={{ width: 48, height: 36, objectFit: 'cover', borderRadius: 4, border: i === 0 ? '2px solid var(--primary)' : '1px solid var(--border-1)' }} />
                        ))}
                        {imageFiles.length > 4 && (
                          <div style={{ width: 48, height: 36, borderRadius: 4, background: 'var(--bg-sunken)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: 'var(--fg-2)', fontWeight: 600 }}>
                            +{imageFiles.length - 4}
                          </div>
                        )}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--fg-3)', marginTop: 6 }}>{imageFiles.length} image{imageFiles.length !== 1 ? 's' : ''} · {imageFiles[0].file.name} is banner</div>
                    </div>
                  )}

                  {/* Fee breakdown */}
                  <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-1)', borderRadius: 'var(--radius-md)', padding: '14px 16px' }}>
                    <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fg-3)' }}>Fees</span>
                    <ul style={{ margin: '10px 0 0', padding: 0, listStyle: 'none', fontSize: 12, color: 'var(--fg-2)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {[['Platform fee', '2.5% + ₹10'], ['Payment gateway', '1.9%']].map(([l, v]) => (
                        <li key={l} style={{ display: 'flex', justifyContent: 'space-between' }}><span>{l}</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span></li>
                      ))}
                      <li style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border-1)', paddingTop: 6, marginTop: 2 }}>
                        <span style={{ color: 'var(--fg-1)', fontWeight: 600 }}>You receive</span>
                        <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600, color: 'var(--fg-1)' }}>95.6%</span>
                      </li>
                    </ul>
                  </div>

                  {/* Checklist */}
                  <div style={{ background: '#fff', border: '1px solid var(--border-1)', borderRadius: 'var(--radius-md)', padding: '14px 16px' }}>
                    <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fg-3)' }}>Before you publish</span>
                    <ul style={{ margin: '10px 0 0', padding: 0, listStyle: 'none', fontSize: 12, color: 'var(--fg-2)', display: 'flex', flexDirection: 'column', gap: 5 }}>
                      {['Add a clear, descriptive title', 'Set accurate start and end times', 'Include at least one ticket type', 'Add a venue address', 'Upload a banner image'].map((tip) => (
                        <li key={tip} style={{ display: 'flex', alignItems: 'flex-start', gap: 7 }}>
                          <span style={{ color: 'var(--fg-4)', marginTop: 1 }}>·</span>
                          <span style={{ lineHeight: 1.5 }}>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </aside>
              </div>
            </form>
          </div>
        </main>
      </div>

      {/* Custom Prompt Input Modal */}
      {showPromptModal && (
        <PromptInputModal
          onClose={() => setShowPromptModal(false)}
          onGenerate={(prompt) => {
            setPendingCustomPrompt(prompt);
            setShowPromptModal(false);
            setShowAiImageModal(true);
          }}
        />
      )}

      {/* AI Image Generation Modal (auto or custom-prompt) */}
      {showAiImageModal && (
        <AiImageModal
          title={watchTitle ?? ''}
          category={watch('category') ?? 'OTHER'}
          venue={watch('venue') ?? ''}
          city={watch('city') ?? ''}
          startAt={watch('startAt') ?? ''}
          description={watch('description') ?? ''}
          existing={imageFiles}
          customPrompt={pendingCustomPrompt}
          onClose={() => { setShowAiImageModal(false); setPendingCustomPrompt(undefined); }}
          onAdd={(merged) => {
            setImageFiles(merged);
            setShowAiImageModal(false);
            setPendingCustomPrompt(undefined);
          }}
        />
      )}
    </div>
  );
}
