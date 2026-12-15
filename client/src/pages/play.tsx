import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useLocalStorageState } from "@/hooks/use-local-storage-state";
import { InfiltrationGame, type ObjectiveState, type StealthState } from "@/game/infiltration-game";
import { GHOST_UNLOCK_KEY } from "@/lib/ghost-mode";
import { InterfaceText } from "@/components/InterfaceText";
import { useInterfaceLanguage } from "@/lib/interface-locale";

function randomSeed() {
  // A fresh procedural layout per run isn't security-sensitive, but crypto.getRandomValues
  // avoids Math.random() static-analysis flags for no real cost.
  return crypto.getRandomValues(new Uint32Array(1))[0]!;
}

/**
 * `/play?seed=1234` replays an exact layout, which makes a run shareable and lets
 * an automated check drive a known facility. Anything unparseable falls back to a
 * random layout.
 */
function initialSeed() {
  const raw = new URLSearchParams(window.location.search).get("seed");
  if (raw === null) return randomSeed();
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed >>> 0 : randomSeed();
}

const CONTROLS: { keys: string; action: string }[] = [
  { keys: "Left click", action: "Move to a tile" },
  { keys: "Click console", action: "Walk over and hack" },
  { keys: "Right click / F", action: "Throw a distraction" },
  { keys: "Ctrl", action: "Crouch — slower, quieter, harder to see" },
  { keys: "Scroll", action: "Zoom" },
  { keys: "Esc", action: "Pause" },
];

const BRIEFING_TEXT =
  "You start outside, on the approach. One gate is cut through the facility's wall and it is the only way in — cross the open ground and it rolls back for you. Inside are connected rooms, patrolling guards, and one console worth hacking. The door to it is locked, so find the keycard first. Stay out of the vision cones — walls and crates break line of sight.";

/** Detection bar colour, so the meter reads as a threat level and not just a number. */
function detectionColor(awareness: number): string {
  if (awareness >= 0.66) return "#ff3b3b";
  if (awareness >= 0.3) return "#ffb020";
  return "#35f0b0";
}

/** The single next step, so the HUD never asks the player to hold two goals. */
function objectiveText({ inside, needsKeycard, hasKeycard }: ObjectiveState): string {
  if (!inside) return "Cross the approach and get through the gate";
  if (needsKeycard && !hasKeycard) return "Find the keycard, then reach the console";
  return "Reach the console and hack it unseen";
}

export default function PlayPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { t } = useInterfaceLanguage();
  const [, setGhostUnlocked] = useLocalStorageState(GHOST_UNLOCK_KEY, false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<InfiltrationGame | null>(null);
  const progressFillRef = useRef<HTMLDivElement>(null);
  const promptRef = useRef<HTMLDivElement>(null);
  // Stealth updates ten times a second, so they are written straight to the DOM
  // rather than through React state — the render loop must never re-render.
  const detectionFillRef = useRef<HTMLDivElement>(null);
  const detectionBarRef = useRef<HTMLSpanElement>(null);
  const stanceRef = useRef<HTMLSpanElement>(null);
  const exposureRef = useRef<HTMLSpanElement>(null);

  const [paused, setPaused] = useState(true);
  const [won, setWon] = useState(false);
  const [objective, setObjective] = useState<ObjectiveState>({
    inside: false,
    needsKeycard: false,
    hasKeycard: false,
  });

  const handleCaught = useCallback(() => {
    toast({ description: "Spotted. Incident report filed — back to the entry point." });
  }, [toast]);

  const handleWin = useCallback(() => {
    setWon(true);
    setGhostUnlocked(true);
  }, [setGhostUnlocked]);

  // The game engine effect below intentionally mounts once (recreating it would tear down and
  // rebuild the WebGL context). Route its callbacks through a ref so it always calls the latest
  // handlers rather than closing over whatever was current at mount time.
  const callbacksRef = useRef({ onCaught: handleCaught, onWin: handleWin });
  useEffect(() => {
    callbacksRef.current = { onCaught: handleCaught, onWin: handleWin };
  }, [handleCaught, handleWin]);

  // Written straight to the DOM: this fires on a 10Hz cadence from the render
  // loop, and routing it through state would re-render the page around the canvas.
  const applyStealth = useCallback(
    ({ stance, awareness, illumination }: StealthState) => {
      const percent = Math.round(awareness * 100);
      if (detectionFillRef.current) {
        detectionFillRef.current.style.width = `${percent}%`;
        detectionFillRef.current.style.backgroundColor = detectionColor(awareness);
      }
      // The bar carries the value for assistive tech, since width and colour alone
      // convey nothing without sight.
      detectionBarRef.current?.setAttribute("aria-valuenow", String(percent));

      // Only write text that actually changed. These nodes are rewritten ten times
      // a second, and needless mutations are wasted work whatever is reading them.
      if (stanceRef.current) {
        const label = t(stance === "crouched" ? "Crouched" : "Standing");
        if (stanceRef.current.textContent !== label) stanceRef.current.textContent = label;
      }
      if (exposureRef.current) {
        const hidden = illumination < 0.25;
        const label = t(hidden ? "In shadow" : "In the open");
        if (exposureRef.current.textContent !== label) {
          exposureRef.current.textContent = label;
          exposureRef.current.className = hidden ? "text-sky-300" : "text-white/40";
        }
      }
    },
    [t]
  );

  const applyStealthRef = useRef(applyStealth);
  useEffect(() => {
    applyStealthRef.current = applyStealth;
  }, [applyStealth]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const game = new InfiltrationGame(canvas, initialSeed(), {
      onPauseChange: setPaused,
      onObjectiveChange: setObjective,
      onCaught: () => callbacksRef.current.onCaught(),
      onWin: () => callbacksRef.current.onWin(),
      onStealthChange: (stealth) => applyStealthRef.current(stealth),
      onHackProgress: (progress, canInteract) => {
        if (progressFillRef.current) {
          progressFillRef.current.style.width = `${progress * 100}%`;
        }
        if (promptRef.current) {
          promptRef.current.style.opacity = canInteract && progress < 1 ? "1" : "0";
        }
      },
    });
    gameRef.current = game;
    game.start();

    return () => {
      game.dispose();
      gameRef.current = null;
    };
    // The engine mounts once and reads the current localized callback through its ref.
  }, []);

  const handleStart = useCallback(() => {
    setWon(false);
    gameRef.current?.setPaused(false);
  }, []);

  const handlePlayAgain = useCallback(() => {
    setWon(false);
    gameRef.current?.regenerate(randomSeed());
    gameRef.current?.setPaused(false);
  }, []);

  const handlePause = useCallback(() => {
    gameRef.current?.setPaused(true);
  }, []);

  const handleExit = useCallback(() => {
    navigate("/");
  }, [navigate]);

  const overlayOpen = paused || won;

  return (
    <div className="fixed inset-0 bg-black">
      <canvas
        ref={canvasRef}
        className="h-full w-full touch-none"
        aria-label="Infiltration game. Click a tile to move, click the console to hack it, right-click to throw a distraction, Ctrl to crouch."
        data-i18n-aria-label={"interface.infiltration_game_click_a_tile_to_57ec1751"}
      />

      {/* In-game HUD, always mounted so refs update imperatively without re-render */}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-6">
        <div className="flex items-center gap-2 self-start">
          <div className="rounded-md border border-white/10 bg-black/60 px-4 py-2 text-sm text-white/80">
            <span className="text-emerald-400">
              <InterfaceText source={"interface.objective_42da0bd8"} />
            </span>{" "}
            <InterfaceText source={"&mdash;"} /> <InterfaceText source={objectiveText(objective)} />
          </div>
          {objective.needsKeycard && (
            <div
              className={
                objective.hasKeycard
                  ? "rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-sm text-amber-300"
                  : "rounded-md border border-white/10 bg-black/60 px-4 py-2 text-sm text-white/40"
              }
            >
              {objective.hasKeycard ? (
                <InterfaceText source={"interface.keycard_acquired_9b94cf1e"} />
              ) : (
                <InterfaceText source={"interface.keycard_32eb3c82"} />
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col items-center gap-2">
          <div
            ref={promptRef}
            className="rounded-md bg-black/70 px-4 py-2 text-sm text-white opacity-0 transition-opacity"
          >
            <InterfaceText source="interface.hacking_stay_in_range_411746f9" />
            <div className="mt-1 h-1.5 w-40 overflow-hidden rounded-full bg-white/20">
              <div ref={progressFillRef} className="h-full w-0 bg-emerald-400" />
            </div>
          </div>
          {/*
            Deliberately not a live region. This is a continuous readout that
            updates ten times a second, so `role="status"` (or <output>, which
            carries it implicitly) would have a screen reader narrating the whole
            group nonstop for the length of a run.
          */}
          <div
            className="flex items-center gap-3 rounded-md border border-white/10 bg-black/60 px-4 py-2 text-xs text-white/70"
            aria-label="Stealth status"
            data-i18n-aria-label={"interface.stealth_status_7d68b31e"}
          >
            <span ref={stanceRef}>
              <InterfaceText source={"interface.standing_5a062a15"} />
            </span>
            <span ref={exposureRef} className="text-white/40">
              <InterfaceText source={"interface.in_the_open_8c9562c7"} />
            </span>
            <span className="flex items-center gap-2">
              <InterfaceText source={"interface.detection_61ecb2cc"} />
              <span
                ref={detectionBarRef}
                role="progressbar"
                aria-label="Guard detection"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={0}
                className="block h-1.5 w-24 overflow-hidden rounded-full bg-white/20"
                data-i18n-aria-label={"interface.guard_detection_16e97615"}
              >
                <span ref={detectionFillRef} className="block h-full w-0 bg-emerald-400" />
              </span>
            </span>
          </div>
          <div className="rounded-md bg-black/50 px-3 py-1 text-xs text-white/50">
            <InterfaceText source="interface.left_click_to_move_ctrl_to_crouch_c319c3ce" />
          </div>
        </div>
      </div>

      {!overlayOpen && (
        // The Button itself can't carry the positioning: the shared .hover-elevate
        // utility forces position: relative on every button, which would win over
        // an `absolute` class here and drop it into normal flow below the canvas.
        <div className="absolute end-6 top-6">
          <Button
            variant="outline"
            size="sm"
            aria-label="Pause the infiltration"
            onClick={handlePause}
            data-i18n-aria-label={"interface.pause_the_infiltration_87834e3b"}
          >
            <InterfaceText source={"interface.pause_44f9bf2d"} />
          </Button>
        </div>
      )}

      {paused && !won && (
        <section
          aria-labelledby="play-briefing-title"
          className="absolute inset-0 flex items-center justify-center bg-black/80 text-white"
        >
          <div className="max-w-md space-y-4 rounded-lg border border-white/10 bg-black/60 p-8 text-center">
            <h1 id="play-briefing-title" className="text-2xl font-bold">
              <InterfaceText source={"interface.ghost_the_terminal_5b3b1d25"} />
            </h1>
            <p className="text-sm text-white/70">
              <InterfaceText source={BRIEFING_TEXT} />
            </p>
            <dl className="mx-auto grid max-w-xs grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-start text-sm text-white/70">
              {CONTROLS.map(({ keys, action }) => (
                <div key={keys} className="contents">
                  <dt className="font-mono text-white/90">
                    <InterfaceText source={keys} />
                  </dt>
                  <dd>
                    <InterfaceText source={action} />
                  </dd>
                </div>
              ))}
            </dl>
            <div className="flex justify-center gap-2 pt-2">
              <Button onClick={handleStart}>
                <InterfaceText source={"interface.begin_infiltration_3dabf887"} />
              </Button>
              <Button variant="outline" onClick={handleExit}>
                <InterfaceText source={"interface.exit_to_questarr_75ef9e6b"} />
              </Button>
            </div>
          </div>
        </section>
      )}

      {won && (
        <section
          aria-labelledby="play-win-title"
          className="absolute inset-0 flex items-center justify-center bg-black/80 text-white"
        >
          <div className="max-w-md space-y-4 rounded-lg border border-emerald-400/30 bg-black/60 p-8 text-center">
            <h1 id="play-win-title" className="text-2xl font-bold text-emerald-400">
              <InterfaceText source={"interface.terminal_hacked_d7f8ba47"} />
            </h1>
            <p className="text-sm text-white/70">
              <InterfaceText source="interface.ghost_mode_is_now_unlocked_find_it_4a364fe7" />
            </p>
            <div className="flex justify-center gap-2 pt-2">
              <Button onClick={handlePlayAgain}>
                <InterfaceText source={"interface.play_again_new_layout_c57ad266"} />
              </Button>
              <Button variant="outline" onClick={handleExit}>
                <InterfaceText source={"interface.exit_to_questarr_75ef9e6b"} />
              </Button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
