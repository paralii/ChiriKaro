import type { HTMLAttributes } from 'react';

type SkeletonProps = HTMLAttributes<HTMLDivElement>;

export function Skeleton({ className = '', ...props }: SkeletonProps) {
  return <div aria-hidden="true" {...props} className={`animate-pulse rounded bg-page ${className}`} />;
}
