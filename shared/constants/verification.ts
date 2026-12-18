// Values of PublishedDataset.verificationStatus, set by the discovery pipeline's image classifier
export const verificationStatuses = [
  {
    value: "confirmed",
    label: "Eye imaging confirmed",
    description: "Eye images were found in the dataset's files.",
  },
  {
    value: "no_eye_images",
    label: "No supported eye image types detected",
    description:
      "Matched on eye imaging keywords, but none of the image types the classifier knows (CFP, IR, UWF, FAF, OCT, OCTA) were found in the files.",
  },
  {
    value: "not_verifiable",
    label: "Could not verify",
    description:
      "The files could not be checked: access is restricted, the dataset is too large, or the images could not be read.",
  },
  {
    value: "pending",
    label: "Pending verification",
    description: "The files have not been checked yet.",
  },
  {
    value: "not_checked",
    label: "Not checked",
    description:
      "Files from this source are not checked yet: only Zenodo and Figshare datasets are.",
  },
] as const;

export type VerificationStatus = (typeof verificationStatuses)[number]["value"];

export const verificationStatusValues = verificationStatuses.map(
  (s) => s.value,
) as [VerificationStatus, ...VerificationStatus[]];
