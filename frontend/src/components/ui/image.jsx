import * as React from "react";
import { cn } from "@/lib/utils";

const FALLBACK_IMAGE = "/fallback-image.svg";

/**
 * Plain image wrapper. Kept as a component so callers do not need to change
 * when image handling moves to a CDN or local asset pipeline.
 */
const Image = React.forwardRef(
  ({ src, alt = "", className, fittingType = "fill", onError, ...props }, ref) => {
    const [failed, setFailed] = React.useState(false);

    React.useEffect(() => setFailed(false), [src]);

    return (
      <img
        ref={ref}
        src={failed || !src ? FALLBACK_IMAGE : src}
        alt={alt}
        className={cn(fittingType === "fit" ? "object-contain" : "object-cover", className)}
        onError={(event) => {
          if (!failed) setFailed(true);
          onError?.(event);
        }}
        {...props}
      />
    );
  },
);
Image.displayName = "Image";

export { Image };
