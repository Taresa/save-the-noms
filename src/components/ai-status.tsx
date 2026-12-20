import { sampleModeForced } from "@/lib/ai/sample-mode";

const CONTACT_URL = "https://github.com/Taresa";

/** Header note saying whether the AI features are on. Which mode applies is fixed per deployment, so this needs no client code. */
export function AiStatus() {
  const enabled = !sampleModeForced();
  return (
    <div className="border-b border-line bg-sunken">
      <p className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-2 gap-y-1 px-4 py-1.5 text-xs text-ink-soft sm:px-6">
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 font-medium ${enabled ? "bg-brand-soft text-brand-strong" : "bg-amber-100 text-amber-900"}`}
        >
          AI features {enabled ? "enabled" : "disabled"}
        </span>
        {enabled ? (
          <span>The AI buttons use a real model.</span>
        ) : (
          <span>
            The AI buttons return labeled sample results made by plain code. Want to see the real AI? Reach out to me on{" "}
            <a href={CONTACT_URL} className="font-medium text-brand-strong underline">
              GitHub
            </a>{" "}
            and I can turn it on.
          </span>
        )}
      </p>
    </div>
  );
}
