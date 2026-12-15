import { InterfaceText } from "@/components/InterfaceText";
import { AchievementAccountSync, type AchievementAccountStatus } from "./AchievementAccountSync";

export type RetroAchievementsStatus = AchievementAccountStatus;

/** Save a RetroAchievements account, turn its achievement sync on or off and run it on demand. */
export function RetroAchievementsSync() {
  return (
    <AchievementAccountSync
      idPrefix="retroachievements"
      apiPath="/api/retroachievements"
      label="RetroAchievements"
      usernameLabel="RetroAchievements username"
      secretLabel="Web API key"
      secretBodyKey="apiKey"
      saveHint="Save your username and Web API key above to use this."
      description={
        <>
          <InterfaceText source={"interface.track_the_achievement_progress_o_c1da0b6d"} />{" "}
          <a
            href="https://retroachievements.org/controlpanel.php"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline-offset-4 hover:underline"
          >
            <InterfaceText source={"interface.retroachievements_settings_3cc96a8c"} />
          </a>
          .
        </>
      }
    />
  );
}
