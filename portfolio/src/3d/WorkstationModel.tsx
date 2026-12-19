import { Desk } from "./Desk";
import { Keyboard } from "./Keyboard";
import { Monitor } from "./Monitor";
import { Mouse } from "./Mouse";

interface WorkstationModelProps {
  monitorHovered: boolean;
  onMonitorHoverChange: (hovered: boolean) => void;
  reducedMotion: boolean;
}

export function WorkstationModel({
  monitorHovered,
  onMonitorHoverChange,
  reducedMotion,
}: WorkstationModelProps) {
  return (
    <group>
      <Desk />
      <Monitor
        hovered={monitorHovered}
        onHoverChange={onMonitorHoverChange}
        reducedMotion={reducedMotion}
      />
      <Keyboard />
      <Mouse />
    </group>
  );
}
