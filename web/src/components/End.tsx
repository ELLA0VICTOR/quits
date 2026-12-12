import { Button } from "./Shared";

export function End() {
  return (
    <section className="end band">
      <div className="wrap">
        <h2>
          Call it <em>quits.</em>
        </h2>
        <div className="cta">
          <Button kind="download">Download for Android</Button>
          <Button kind="source">Source on GitHub</Button>
        </div>
      </div>
    </section>
  );
}
