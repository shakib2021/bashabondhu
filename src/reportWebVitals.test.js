import { vi } from 'vitest';
import reportWebVitals from './reportWebVitals';

const vitals = {
  getCLS: vi.fn(),
  getFID: vi.fn(),
  getFCP: vi.fn(),
  getLCP: vi.fn(),
  getTTFB: vi.fn(),
};

vi.mock('web-vitals', () => vitals);

test('does nothing when no callback is supplied', () => {
  expect(() => reportWebVitals()).not.toThrow();
  expect(() => reportWebVitals(null)).not.toThrow();
  expect(vitals.getCLS).not.toHaveBeenCalled();
});

test('registers the callback with every web-vital metric', async () => {
  const onPerfEntry = vi.fn();

  reportWebVitals(onPerfEntry);

  await vi.waitFor(() => {
    expect(vitals.getCLS).toHaveBeenCalledWith(onPerfEntry);
    expect(vitals.getFID).toHaveBeenCalledWith(onPerfEntry);
    expect(vitals.getFCP).toHaveBeenCalledWith(onPerfEntry);
    expect(vitals.getLCP).toHaveBeenCalledWith(onPerfEntry);
    expect(vitals.getTTFB).toHaveBeenCalledWith(onPerfEntry);
  });
});
