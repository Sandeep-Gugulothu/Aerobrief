import { cn } from "@/lib/utils";
import Image from "next/image";

export function Logo({
  width,
  height,
  className,
  iconOnly = false,
}: {
  width?: number;
  height?: number;
  className?: string;
  iconOnly?: boolean;
}) {
  const size = height ?? width ?? 28;

  return (
    <div
      aria-label="AeroVest"
      className={cn("relative z-30 flex items-center gap-2.5", className)}
    >
      <Image
        src="/images/logo_dark.svg"
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        className="block rounded-lg dark:hidden"
      />
      <Image
        src="/images/logo_light.svg"
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        className="hidden rounded-lg dark:block"
      />
      {!iconOnly && (
        <span className="truncate text-[1.1rem] font-bold leading-none tracking-tight text-foreground group-data-[state=collapsed]:hidden">
          AeroVest
        </span>
      )}
    </div>
  );
}
