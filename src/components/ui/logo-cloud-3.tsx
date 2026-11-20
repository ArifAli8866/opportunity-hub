import { InfiniteSlider } from "@/components/ui/infinite-slider";
import { cn } from "@/lib/utils";

export type Logo = {
  /** Display name, also the accessible label. */
  name: string;
  /** Monochrome SVG; painted in the current text colour, so it follows the theme. Omit for a text-only wordmark. */
  src?: string;
};

type LogoCloudProps = React.ComponentProps<"div"> & {
  logos: Logo[];
};

export function LogoCloud({ className, logos, ...props }: LogoCloudProps) {
  return (
    <div
      {...props}
      className={cn(
        "overflow-hidden py-4 [mask-image:linear-gradient(to_right,transparent,black,transparent)]",
        className,
      )}
    >
      <InfiniteSlider gap={44} reverse speed={50} speedOnHover={18}>
        {logos.map((logo) => (
          <span
            key={`logo-${logo.name}`}
            className="flex shrink-0 select-none items-center gap-2 text-fg-muted transition-colors duration-300 hover:text-fg"
          >
            {logo.src ? (
              <span
                aria-hidden="true"
                className="size-5 bg-current md:size-[22px]"
                style={{
                  maskImage: `url(${logo.src})`,
                  WebkitMaskImage: `url(${logo.src})`,
                  maskSize: "contain",
                  WebkitMaskSize: "contain",
                  maskRepeat: "no-repeat",
                  WebkitMaskRepeat: "no-repeat",
                  maskPosition: "center",
                }}
              />
            ) : null}
            <span className="whitespace-nowrap text-[15px] font-semibold tracking-tight md:text-base">{logo.name}</span>
          </span>
        ))}
      </InfiniteSlider>
    </div>
  );
}
