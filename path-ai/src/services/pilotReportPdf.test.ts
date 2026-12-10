import { describe, it, expect } from 'vitest';
import { SAMPLE_REPORT } from '@/lib/sampleReport';
import { renderReportPdfBuffer } from './pdfService';

describe('pilot report PDF', () => {
  it('renders the pilot sample (starting options, no fit labels) to a PDF', async () => {
    expect(SAMPLE_REPORT.pilot.startingOptions.length).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(SAMPLE_REPORT)).not.toMatch(/Closer match|Good overlap/);
    const buffer = await renderReportPdfBuffer(SAMPLE_REPORT);
    expect(buffer.subarray(0, 4).toString()).toBe('%PDF');
    expect(buffer.length).toBeGreaterThan(5_000);
  }, 30_000);
});
