import dotenv from 'dotenv';

// Read before Next parses its CLI options, so PORT also comes from .env.
// Node watch mode starts a fresh process on each save, refreshing DB pools too.
// Environment variables supplied by the hosting platform keep precedence.
dotenv.config({ path: '.env', quiet: true });

await import('next/dist/bin/next');
