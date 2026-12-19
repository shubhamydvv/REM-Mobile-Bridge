import { ArrowLeft } from "lucide-react";
import { useOsStore } from "../../store/useOsStore";
import { AppWindow } from "./AppWindow";
import { DesktopTransition } from "./DesktopTransition";
import { Dock } from "./Dock";
import { Taskbar } from "./Taskbar";
import { ArchitectureApp } from "./apps/ArchitectureApp";
import { ContactApp } from "./apps/ContactApp";
import { OverviewApp } from "./apps/OverviewApp";
import { RelaySimulatorApp } from "./apps/RelaySimulatorApp";
import { ResumeApp } from "./apps/ResumeApp";
import { SettingsApp } from "./apps/SettingsApp";
import { ShowcaseApp } from "./apps/ShowcaseApp";

export function Desktop() {
  const phase = useOsStore((s) => s.phase);
  const setCameraMode = useOsStore((s) => s.setCameraMode);

  return (
    <DesktopTransition>
      <div className="os-desktop-layer">
        <Taskbar />

        {phase === "inspect" ? (
          <div className="inspect-hud">
            <span>
              3D Workstation Inspector — Drag to rotate within safe bounds ·
              Scroll to zoom
            </span>
            <button
              type="button"
              className="primary-btn small"
              onClick={() => setCameraMode("desktop")}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Return to OS Desktop</span>
            </button>
          </div>
        ) : (
          <main className="desktop-workspace" aria-label="REM OS Workspace">
            <AppWindow id="overview">
              <OverviewApp />
            </AppWindow>
            <AppWindow id="showcase">
              <ShowcaseApp />
            </AppWindow>
            <AppWindow id="simulator">
              <RelaySimulatorApp />
            </AppWindow>
            <AppWindow id="architecture">
              <ArchitectureApp />
            </AppWindow>
            <AppWindow id="resume">
              <ResumeApp />
            </AppWindow>
            <AppWindow id="contact">
              <ContactApp />
            </AppWindow>
            <AppWindow id="settings">
              <SettingsApp />
            </AppWindow>
          </main>
        )}

        <Dock />
      </div>
    </DesktopTransition>
  );
}
