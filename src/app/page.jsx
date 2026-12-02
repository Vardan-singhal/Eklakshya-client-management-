'use client';

import dynamic from 'next/dynamic';

const BusinessManagerApp = dynamic(() => import('../components/App'), { ssr: false });

export default function HomePage() {
  return <BusinessManagerApp />;
}
