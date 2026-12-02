import Image from 'next/image';

export default function BrandLogo({ className = '', priority = false }) {
  return (
    <Image
      src="/full-logo.webp"
      alt="Eklakshya Solutions"
      width={960}
      height={640}
      className={`brand-logo ${className}`}
      priority={priority}
    />
  );
}
