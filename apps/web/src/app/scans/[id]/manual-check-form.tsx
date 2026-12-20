'use client';

import { useState, useTransition, type FormEvent } from 'react';
import type { ManualCheck } from '@ally/core';
import { saveManualCheck } from './actions';

const STATUS_OPTIONS: { value: ManualCheck['status']; label: string }[] = [
  { value: 'manual-required', label: 'Manual required' },
  { value: 'pass', label: 'Pass' },
  { value: 'fail', label: 'Fail' },
];

export function ManualCheckForm({ scanId, check }: { scanId: string; check: ManualCheck }) {
  const [status, setStatus] = useState<ManualCheck['status']>(check.status);
  const [notes, setNotes] = useState(check.notes ?? '');
  const [reviewer, setReviewer] = useState(check.reviewer ?? '');
  const [saved, setSaved] = useState<ManualCheck>(check);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setError(null);
    startTransition(async () => {
      const result = await saveManualCheck(scanId, check.criterion, {
        status,
        notes,
        reviewer,
      });
      if ('error' in result) {
        setError(result.error);
        return;
      }
      setSaved(result.manualCheck);
      setStatus(result.manualCheck.status);
      setNotes(result.manualCheck.notes ?? '');
      setReviewer(result.manualCheck.reviewer ?? '');
      setMessage('Saved');
    });
  }

  return (
    <form className="manual-form" onSubmit={handleSubmit}>
      <div className="manual-row">
        <label>
          Status
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as ManualCheck['status'])}
            disabled={pending}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        {saved.updatedAt ? (
          <span className="muted">
            Updated <time dateTime={saved.updatedAt}>{saved.updatedAt}</time>
          </span>
        ) : null}
      </div>
      <label>
        Notes
        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={2}
          maxLength={5000}
          disabled={pending}
        />
      </label>
      <label>
        Reviewer
        <input
          value={reviewer}
          onChange={(event) => setReviewer(event.target.value)}
          maxLength={200}
          disabled={pending}
        />
      </label>
      <div className="manual-actions">
        <button className="btn" type="submit" disabled={pending}>
          {pending ? 'Saving…' : 'Save annotation'}
        </button>
        {message ? <span role="status">{message}</span> : null}
        {error ? (
          <span role="alert" className="error">
            {error}
          </span>
        ) : null}
      </div>
    </form>
  );
}
