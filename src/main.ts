import { run } from './runtime.js';
import { search } from './registry.js';
await run({ taxIds: ['22099131', '04541302'] }, search, 'company-record', 'businessAccountingNo');
