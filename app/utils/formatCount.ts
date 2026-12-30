const compactFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
  notation: "compact",
});

/** 1215014 becomes "1.2M" */
export const formatCompactCount = (count: number) =>
  compactFormatter.format(count);
