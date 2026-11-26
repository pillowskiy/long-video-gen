import { assetUrl } from '#shared/api/transport.ts';

import { cn } from '../cn.ts';

const sizes = {
  xs: 'size-5 text-[9px]',
  sm: 'size-7 text-[11px]',
  lg: 'size-14 text-base',
};

const initialsOf = (name: string) =>
  name
    .replace(/^the\s+/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');

/** A face for a name: its picture once there is one, its initials until then. */
export function Avatar({
  name,
  image,
  size = 'sm',
  className,
}: {
  name: string;
  image: string | undefined;
  size?: keyof typeof sizes;
  className?: string;
}) {
  return (
    <span
      title={name}
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-strong font-bold text-muted ring-2 ring-background',
        sizes[size],
        className,
      )}
    >
      {image ? (
        <img src={assetUrl(image)} alt="" className="size-full object-cover" />
      ) : (
        initialsOf(name)
      )}
    </span>
  );
}
