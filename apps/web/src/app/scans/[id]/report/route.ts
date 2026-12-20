import { getReportHtml } from '@/lib/api';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const html = await getReportHtml(id);
    return new Response(html, {
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
  } catch (error) {
    return new Response(error instanceof Error ? error.message : 'Report unavailable', {
      status: 502,
    });
  }
}
