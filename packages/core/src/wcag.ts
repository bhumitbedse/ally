import type { WcagLevel } from './types.ts';

export interface CriterionInfo {
  name: string;
  level: 'A' | 'AA' | 'AAA';
  version: string;
}

export const CRITERIA: Record<string, CriterionInfo> = {
  '1.1.1': { name: 'Non-text Content', level: 'A', version: '2.0' },
  '1.2.1': { name: 'Audio-only and Video-only (Prerecorded)', level: 'A', version: '2.0' },
  '1.2.2': { name: 'Captions (Prerecorded)', level: 'A', version: '2.0' },
  '1.2.3': { name: 'Audio Description or Media Alternative (Prerecorded)', level: 'A', version: '2.0' },
  '1.2.4': { name: 'Captions (Live)', level: 'AA', version: '2.0' },
  '1.2.5': { name: 'Audio Description (Prerecorded)', level: 'AA', version: '2.0' },
  '1.3.1': { name: 'Info and Relationships', level: 'A', version: '2.0' },
  '1.3.2': { name: 'Meaningful Sequence', level: 'A', version: '2.0' },
  '1.3.3': { name: 'Sensory Characteristics', level: 'A', version: '2.0' },
  '1.3.4': { name: 'Orientation', level: 'AA', version: '2.1' },
  '1.3.5': { name: 'Identify Input Purpose', level: 'AA', version: '2.1' },
  '1.4.1': { name: 'Use of Color', level: 'A', version: '2.0' },
  '1.4.3': { name: 'Contrast (Minimum)', level: 'AA', version: '2.0' },
  '1.4.4': { name: 'Resize Text', level: 'AA', version: '2.0' },
  '1.4.5': { name: 'Images of Text', level: 'AA', version: '2.0' },
  '1.4.10': { name: 'Reflow', level: 'AA', version: '2.1' },
  '1.4.11': { name: 'Non-text Contrast', level: 'AA', version: '2.1' },
  '1.4.12': { name: 'Text Spacing', level: 'AA', version: '2.1' },
  '1.4.13': { name: 'Content on Hover or Focus', level: 'AA', version: '2.1' },
  '2.1.1': { name: 'Keyboard', level: 'A', version: '2.0' },
  '2.1.2': { name: 'No Keyboard Trap', level: 'A', version: '2.0' },
  '2.1.4': { name: 'Character Key Shortcuts', level: 'A', version: '2.1' },
  '2.2.1': { name: 'Timing Adjustable', level: 'A', version: '2.0' },
  '2.2.2': { name: 'Pause, Stop, Hide', level: 'A', version: '2.0' },
  '2.3.1': { name: 'Three Flashes or Below Threshold', level: 'A', version: '2.0' },
  '2.4.1': { name: 'Bypass Blocks', level: 'A', version: '2.0' },
  '2.4.2': { name: 'Page Titled', level: 'A', version: '2.0' },
  '2.4.3': { name: 'Focus Order', level: 'A', version: '2.0' },
  '2.4.4': { name: 'Link Purpose (In Context)', level: 'A', version: '2.0' },
  '2.4.6': { name: 'Headings and Labels', level: 'AA', version: '2.0' },
  '2.4.7': { name: 'Focus Visible', level: 'AA', version: '2.1' },
  '2.4.11': { name: 'Focus Not Obscured (Minimum)', level: 'AA', version: '2.2' },
  '2.5.1': { name: 'Pointer Gestures', level: 'A', version: '2.1' },
  '2.5.2': { name: 'Pointer Cancellation', level: 'A', version: '2.1' },
  '2.5.3': { name: 'Label in Name', level: 'A', version: '2.1' },
  '2.5.4': { name: 'Motion Actuation', level: 'A', version: '2.1' },
  '2.5.7': { name: 'Dragging Movements', level: 'AA', version: '2.2' },
  '2.5.8': { name: 'Target Size (Minimum)', level: 'AA', version: '2.2' },
  '3.1.1': { name: 'Language of Page', level: 'A', version: '2.0' },
  '3.1.2': { name: 'Language of Parts', level: 'AA', version: '2.0' },
  '3.2.1': { name: 'On Focus', level: 'A', version: '2.0' },
  '3.2.2': { name: 'On Input', level: 'A', version: '2.0' },
  '3.2.3': { name: 'Consistent Navigation', level: 'AA', version: '2.0' },
  '3.2.4': { name: 'Consistent Identification', level: 'AA', version: '2.0' },
  '3.2.6': { name: 'Consistent Help', level: 'A', version: '2.2' },
  '3.3.1': { name: 'Error Identification', level: 'A', version: '2.0' },
  '3.3.2': { name: 'Labels or Instructions', level: 'A', version: '2.0' },
  '3.3.3': { name: 'Error Suggestion', level: 'AA', version: '2.0' },
  '3.3.4': { name: 'Error Prevention (Legal, Financial, Data)', level: 'AA', version: '2.0' },
  '3.3.7': { name: 'Redundant Entry', level: 'A', version: '2.2' },
  '3.3.8': { name: 'Accessible Authentication (Minimum)', level: 'AA', version: '2.2' },
  '4.1.2': { name: 'Name, Role, Value', level: 'A', version: '2.0' },
  '4.1.3': { name: 'Status Messages', level: 'AA', version: '2.0' },
};

export const CRITERION_TAG = /^wcag(\d)(\d)(\d+)$/;

export function criteriaFromTags(tags: string[]): string[] {
  const out: string[] = [];
  for (const tag of tags) {
    const m = CRITERION_TAG.exec(tag);
    if (!m) continue;
    const criterion = `${m[1]}.${m[2]}.${Number.parseInt(m[3], 10)}`;
    if (!out.includes(criterion)) out.push(criterion);
  }
  return out;
}

const LEVEL_RANK: Record<WcagLevel, number> = { unknown: 0, AAA: 1, AA: 2, A: 3 };

export function levelForCriteria(criteria: string[]): WcagLevel {
  let best: WcagLevel = 'unknown';
  for (const c of criteria) {
    const info = CRITERIA[c];
    if (!info) continue;
    if (LEVEL_RANK[info.level] > LEVEL_RANK[best]) best = info.level;
  }
  return best;
}

export function criterionName(criterion: string): string {
  return CRITERIA[criterion]?.name ?? criterion;
}

export const WCAG_22_AA = Object.keys(CRITERIA);
