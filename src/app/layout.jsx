import 'bootstrap/dist/css/bootstrap.min.css';
import '../styles/theme.css';
import '../styles/layout.css';
import '../styles/components.css';
import '../styles/responsive.css';
import '../styles/auth.css';
import '../styles/dashboard.css';
import '../styles/quotations.css';

export const metadata = {
  title: 'Eklakshya Business Manager',
  icons: { icon: '/full-logo.webp', apple: '/full-logo.webp' },
  description:
    'Premium business management dashboard for Eklakshya Solutions — clients, projects, payments, domains, invoices and analytics.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Manrope:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
