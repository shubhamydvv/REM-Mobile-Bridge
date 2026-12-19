import { ExternalLink, Mail } from "lucide-react";

export function ContactApp() {
  return (
    <div className="app-pane contact-center">
      <div className="glass-card wide-center">
        <span className="node-kicker">OPEN TO OPPORTUNITIES</span>
        <h2>Let’s Build Something Resilient.</h2>
        <p className="muted-sm">
          Update the email and LinkedIn placeholders in{" "}
          <code>ContactApp.tsx</code> whenever you are ready to share with
          recruiters.
        </p>

        <div className="app-btn-row center">
          <a
            className="primary-btn"
            href="https://github.com/shubhamydvv"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>GitHub (@shubhamydvv)</span>
            <ExternalLink size={14} aria-hidden="true" />
          </a>
          <a className="secondary-btn" href="mailto:your-email@example.com">
            <Mail size={14} aria-hidden="true" />
            <span>your-email@example.com</span>
          </a>
          <a
            className="secondary-btn"
            href="https://www.linkedin.com/in/your-handle"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>LinkedIn</span>
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
