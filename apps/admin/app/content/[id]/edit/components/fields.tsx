'use client';

import type { ReactNode } from 'react';

import { errorsAt, type FieldError } from '@/lib/content';

export const fieldId = (path: string) => `field-${path.replace(/\./g, '-')}`;

interface TextFieldProps {
  label: string;
  path: string;
  value: string;
  onChange: (value: string) => void;
  errors: readonly FieldError[];
  multiline?: boolean;
  rows?: number;
  hint?: ReactNode;
  placeholder?: string;
}

/** Labelled input/textarea that shows its own errors and is marked invalid for screen readers. */
export function TextField({
  label,
  path,
  value,
  onChange,
  errors,
  multiline,
  rows = 3,
  hint,
  placeholder,
}: TextFieldProps) {
  const id = fieldId(path);
  const messages = errorsAt(errors, path);
  const describedBy = [hint ? `${id}-hint` : null, messages.length ? `${id}-err` : null]
    .filter(Boolean)
    .join(' ');
  const common = {
    id,
    value,
    placeholder,
    'aria-invalid': messages.length > 0,
    'aria-describedby': describedBy || undefined,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
  };

  return (
    <div className="field">
      <label htmlFor={id}>
        <span>{label}</span>
      </label>
      {multiline ? <textarea rows={rows} {...common} /> : <input type="text" {...common} />}
      {hint && (
        <span id={`${id}-hint`} className="hint">
          {hint}
        </span>
      )}
      {messages.length > 0 && (
        <span id={`${id}-err`} className="error-text">
          {messages.join('. ')}
        </span>
      )}
    </div>
  );
}

interface ListSectionProps<T> {
  title: string;
  path: string;
  items: readonly T[];
  min: number;
  max: number;
  errors: readonly FieldError[];
  onChange: (items: T[]) => void;
  create: () => T;
  itemLabel: (index: number) => string;
  renderItem: (item: T, index: number, update: (item: T) => void) => ReactNode;
  description?: ReactNode;
}

/** T030: add / reorder / delete for template sections with count limits. */
export function ListSection<T>({
  title,
  path,
  items,
  min,
  max,
  errors,
  onChange,
  create,
  itemLabel,
  renderItem,
  description,
}: ListSectionProps<T>) {
  const own = errorsAt(errors, path);
  const nested = errorsAt(errors, path, true);
  const countOk = items.length >= min && items.length <= max;

  const update = (index: number, item: T) =>
    onChange(items.map((x, i) => (i === index ? item : x)));
  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved as T);
    onChange(next);
  };

  return (
    <section
      id={fieldId(path)}
      className={`section${nested.length ? ' has-error' : ''}`}
      aria-labelledby={`${fieldId(path)}-title`}
    >
      <div className="section-head">
        <h2 id={`${fieldId(path)}-title`}>{title}</h2>
        <span className={countOk ? 'count-ok' : 'count-bad'}>
          {items.length} of {min}–{max}
        </span>
      </div>
      {description && <p className="hint">{description}</p>}
      {own.length > 0 && (
        <p className="error-text" role="status">
          {own.join('. ')}
        </p>
      )}
      {items.map((item, index) => {
        const itemErrors = errorsAt(errors, `${path}.${index}`, true);
        return (
          <div key={index} className={`item${itemErrors.length ? ' has-error' : ''}`}>
            <div className="section-head">
              <h3>{itemLabel(index)}</h3>
              <div className="item-tools">
                <button
                  type="button"
                  className="btn btn-small"
                  onClick={() => moveItem(index, index - 1)}
                  disabled={index === 0}
                  aria-label={`Move ${itemLabel(index)} up`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="btn btn-small"
                  onClick={() => moveItem(index, index + 1)}
                  disabled={index === items.length - 1}
                  aria-label={`Move ${itemLabel(index)} down`}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="btn btn-small btn-danger"
                  onClick={() => onChange(items.filter((_, i) => i !== index))}
                  aria-label={`Delete ${itemLabel(index)}`}
                >
                  Delete
                </button>
              </div>
            </div>
            {renderItem(item, index, (next) => update(index, next))}
          </div>
        );
      })}
      <div>
        <button
          type="button"
          className="btn btn-small"
          onClick={() => onChange([...items, create()])}
          disabled={items.length >= max}
        >
          Add {title.toLowerCase().replace(/s$/, '')}
        </button>
      </div>
    </section>
  );
}
