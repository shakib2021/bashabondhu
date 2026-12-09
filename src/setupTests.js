import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/dom';

// React 19 and the full component tree can take longer than the 1 s default
// when the whole suite runs in parallel. A slightly longer async timeout keeps
// the assertions deterministic without weakening what they check.
configure({ asyncUtilTimeout: 3000 });
