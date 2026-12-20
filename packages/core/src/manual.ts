import type { Issue, ManualCheck } from './types.js';
import { CRITERIA } from './wcag.js';

export interface ManualPrompt {
  criterion: string;
  prompt: string;
}

export const MANUAL_PROMPTS: ManualPrompt[] = [
  { criterion: '1.2.1', prompt: 'Are audio-only and video-only content accompanied by a transcript or audio description?' },
  { criterion: '1.2.2', prompt: 'Do all prerecorded videos have accurate synchronized captions?' },
  { criterion: '1.2.3', prompt: 'Do prerecorded videos have audio description or a full text alternative?' },
  { criterion: '1.2.4', prompt: 'Do live videos have real-time captions?' },
  { criterion: '1.2.5', prompt: 'Do prerecorded videos have audio description of visual information?' },
  { criterion: '1.3.2', prompt: 'Does the reading order in the DOM match the meaningful visual sequence?' },
  { criterion: '1.3.3', prompt: 'Are instructions free of reliance on shape, size, color, or position alone?' },
  { criterion: '1.4.1', prompt: 'Is color never the only means of conveying information or indicating an action?' },
  { criterion: '1.4.4', prompt: 'Can text be resized to 200% without loss of content or functionality?' },
  { criterion: '1.4.10', prompt: 'Does content reflow at 320px width without two-dimensional scrolling (except data tables)?' },
  { criterion: '1.4.13', prompt: 'Is content on hover/focus dismissible, hoverable, and persistent?' },
  { criterion: '2.1.1', prompt: 'Can all functionality be operated through a keyboard alone?' },
  { criterion: '2.1.2', prompt: 'Can keyboard focus be moved away from every component using only the keyboard?' },
  { criterion: '2.2.1', prompt: 'Can time limits be turned off, adjusted, or extended (except real-time exceptions)?' },
  { criterion: '2.2.2', prompt: 'Can moving, blinking, or auto-updating content be paused, stopped, or hidden?' },
  { criterion: '2.3.1', prompt: 'Does no content flash more than three times per second above the threshold?' },
  { criterion: '2.4.3', prompt: 'Does keyboard focus move through the page in a meaningful, logical order?' },
  { criterion: '2.4.11', prompt: 'Is focused content never entirely hidden by sticky headers, footers, or overlays?' },
  { criterion: '2.5.1', prompt: 'Is multi-point or path-based gesture functionality also available with a single pointer?' },
  { criterion: '2.5.2', prompt: 'Can pointer actions be cancelled, and do they trigger on up-events rather than down-events?' },
  { criterion: '2.5.4', prompt: 'Can device-motion or user-motion activated functionality also be operated with standard controls?' },
  { criterion: '2.5.7', prompt: 'Can dragging movements be accomplished with a single pointer without dragging?' },
  { criterion: '2.5.8', prompt: 'Are pointer targets at least 24x24 CSS pixels (or meet an exception)?' },
  { criterion: '3.2.1', prompt: 'Does receiving focus never unexpectedly change context?' },
  { criterion: '3.2.2', prompt: 'Does changing a form control value never unexpectedly change context?' },
  { criterion: '3.2.3', prompt: 'Is navigation repeated across pages in the same relative order?' },
  { criterion: '3.2.4', prompt: 'Are components with the same functionality identified consistently across pages?' },
  { criterion: '3.3.1', prompt: 'Are input errors identified in text and described to the user?' },
  { criterion: '3.3.3', prompt: 'Are error messages specific suggestions for correction when known?' },
  { criterion: '3.3.4', prompt: 'Can legal, financial, or data-submission actions be reviewed, confirmed, or reversed?' },
  { criterion: '3.3.7', prompt: 'Is information previously entered not required to be re-entered in the same process?' },
  { criterion: '3.3.8', prompt: 'Is authentication free of cognitive function tests (with permitted alternatives)?' },
];

export function manualChecksFor(_issues: Issue[] = []): ManualCheck[] {
  return MANUAL_PROMPTS.map(({ criterion, prompt }) => {
    const info = CRITERIA[criterion];
    return {
      criterion,
      name: info?.name ?? criterion,
      level: info?.level ?? 'unknown',
      prompt,
      status: 'manual-required' as const,
    };
  });
}
