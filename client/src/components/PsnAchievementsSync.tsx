import { InterfaceText } from "@/components/InterfaceText";
import { AchievementAccountSync } from "./AchievementAccountSync";

/** Save a PlayStation NPSSO token, turn the trophy sync on or off and run it on demand. */
export function PsnAchievementsSync() {
  return (
    <AchievementAccountSync
      idPrefix="psn-achievements"
      apiPath="/api/psn-achievements"
      label="PlayStation"
      secretLabel="NPSSO token"
      secretBodyKey="npsso"
      saveHint="Save your NPSSO token above to use this."
      description={
        <>
          <InterfaceText source={"interface.track_the_trophy_progress_of_you_9cde6883"} />{" "}
          <a
            href="https://www.playstation.com"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline-offset-4 hover:underline"
          >
            <InterfaceText source={"interface.playstation_com_70050e6e"} />
          </a>
          <InterfaceText source={"interface.then_open_b0dc03ce"} />{" "}
          <a
            href="https://ca.account.sony.com/api/v1/ssocookie"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline-offset-4 hover:underline"
          >
            <InterfaceText source={"interface.ca_account_sony_com_api_v1_ssoco_d60e483d"} />
          </a>{" "}
          <InterfaceText source={"interface.and_copy_the_64_character_7c93168c"} />{" "}
          <code>npsso</code>{" "}
          <InterfaceText source={"interface.value_it_is_a_session_token_keep_4b91c383"} />
        </>
      }
    />
  );
}
