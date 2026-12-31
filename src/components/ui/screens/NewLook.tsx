"use client";

import { useId } from "react";
import { graphicsHint, switched, UPGRADES, UPGRADE_WORDS } from "@/game/config/graphics";
import { useSettingsStore } from "@/game/state/settingsStore";
import { useRung } from "../../canvas/lib/useQuality";
import { Switch } from "../kit/Fields";
import { Icon } from "../kit/Icon";

/** One switch for the new look as a whole and, folded up under it, one for each of its parts. The picture behind the card changes at once. */
export function NewLook() {
  const graphics = useSettingsStore((state) => state.graphics);
  const update = useSettingsStore((state) => state.update);
  const { tier, most } = useRung();
  const id = useId();

  return (
    <div className="setting setting--look">
      <label htmlFor={`${id}-look`} className="setting__name">
        <span className="setting__icon setting__icon--sky">
          <Icon name="brush" />
        </span>
        <span className="setting__label">New look</span>
      </label>
      <Switch
        checked={graphics.newLook}
        id={`${id}-look`}
        describedBy={`${id}-look-hint`}
        onChange={(newLook) => update({ graphics: { ...graphics, newLook } })}
      />
      <p id={`${id}-look-hint`} className="setting__hint">
        {graphicsHint(tier, graphics, most)}
      </p>
      {graphics.newLook && tier !== "low" && (
        <details className="fold setting__wide">
          <summary>Switch its parts one by one</summary>
          <ul className="look-parts">
            {UPGRADES.map((upgrade) => (
              <li key={upgrade} className="look-part">
                <label htmlFor={`${id}-${upgrade}`} className="look-part__name">
                  {UPGRADE_WORDS[upgrade].name}
                </label>
                <Switch
                  checked={!graphics.off.includes(upgrade)}
                  id={`${id}-${upgrade}`}
                  describedBy={`${id}-${upgrade}-hint`}
                  onChange={(on) => update({ graphics: switched(graphics, upgrade, on) })}
                />
                <p id={`${id}-${upgrade}-hint`} className="setting__hint">
                  {UPGRADE_WORDS[upgrade].tells}
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
