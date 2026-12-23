import { serve } from './dist/server/node.js';

// This example has browser sessions but no login. Keep it local.
serve({ host: 'localhost' });
