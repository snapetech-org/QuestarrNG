import { InterfaceText } from "@/components/InterfaceText";
import { AchievementAccountSync } from "./AchievementAccountSync";

/** Save an OpenXBL key, turn the Xbox achievement sync on or off and run it on demand. */
export function XboxAchievementsSync() {
  return (
    <AchievementAccountSync
      idPrefix="xbox-achievements"
      apiPath="/api/xbox-achievements"
      label="Xbox"
      secretLabel="OpenXBL API key"
      secretBodyKey="apiKey"
      saveHint="Save your OpenXBL API key above to use this."
      description={
        <>
          <InterfaceText source={"interface.track_the_achievement_progress_o_438ddf3a"} />{" "}
          <a
            href="https://xbl.io"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline-offset-4 hover:underline"
          >
            <InterfaceText source={"interface.xbl_io_91a79ab1"} />
          </a>{" "}
          <InterfaceText source={"interface.with_your_microsoft_account_and__8bd21f67"} />
        </>
      }
    />
  );
}
