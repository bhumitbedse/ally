'use server';

import { revalidatePath } from 'next/cache';
import type { ManualCheck } from '@ally/core';
import { updateManualCheck } from '@/lib/api';

export async function saveManualCheck(
  scanId: string,
  criterion: string,
  input: { status: ManualCheck['status']; notes: string; reviewer: string },
): Promise<{ manualCheck: ManualCheck } | { error: string }> {
  try {
    const manualCheck = await updateManualCheck(scanId, criterion, input);
    revalidatePath(`/scans/${encodeURIComponent(scanId)}`);
    return { manualCheck };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}
