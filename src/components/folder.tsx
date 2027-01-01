import type { Tone } from "./tones";

type FolderProps = {
  tone: Tone;
  /** The ID of the heading, which names the section. */
  headingId: string;
  heading: string;
  /** Shown beside the heading. */
  count?: number;
  headingProps?: React.ComponentProps<"h2">;
  children: React.ReactNode;
};

/** A section that looks like a folder, with its heading on the tab. */
export function Folder({
  tone,
  headingId,
  heading,
  count,
  headingProps,
  children,
}: FolderProps) {
  return (
    <section
      data-tone={tone}
      aria-labelledby={headingId}
      className="folder scroll-mt-4"
    >
      <div className="folder-head">
        <div className="tab folder-tab">
          <h2 id={headingId} {...headingProps}>
            {heading}
          </h2>
          {count !== undefined && <span className="font-black">{count}</span>}
        </div>
      </div>
      <div className="folder-body rows">{children}</div>
    </section>
  );
}
