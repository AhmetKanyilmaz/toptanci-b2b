/* eslint-disable @next/next/no-img-element */
import { withBasePath } from '../lib/demoClient';

type BrandLogoProps = {
  compact?: boolean;
  className?: string;
};

export default function BrandLogo({ compact = false, className = '' }: BrandLogoProps) {
  return (
    <span className={`inline-flex items-center ${className}`}>
      <img
        src={withBasePath('/logo.png')}
        alt="Toptancım"
        className={`${compact ? 'h-9 sm:h-10' : 'h-11 sm:h-12'} w-auto object-contain`}
      />
    </span>
  );
}
