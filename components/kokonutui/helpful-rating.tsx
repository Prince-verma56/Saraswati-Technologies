"use client";

/**
 * @author: @kokonutui
 * @description: Helpful Rating
 * @version: 1.0.0
 * @date: 2026-11-08
 * @license: MIT
 * @website: https://kokonutui.com
 * @github: https://github.com/kokonut-labs/kokonutui
 */

import { Check } from "lucide-react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { type KeyboardEvent, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface HelpfulRatingProps {
  question?: string;
  onSubmit?: (feedback: {
    rating: number;
    reasons: string[];
    note: string;
  }) => void;
  className?: string;
}

interface Level {
  label: string;
  color: string;
  /** How far the mouth bends: below 0 frowns, above 0 smiles. */
  mouth: number;
  /** Brows tilt up in the middle when sad; 0 hides them. */
  brow: number;
  /** Eye height; small when the face is grinning. */
  eye: number;
}

const LEVELS: Level[] = [
  { label: "Awful", color: "#f43f5e", mouth: -13, brow: 6, eye: 6 },
  { label: "Meh", color: "#f97316", mouth: -6, brow: 3, eye: 6 },
  { label: "Okay", color: "#a1a1aa", mouth: 0, brow: 0, eye: 6 },
  { label: "Good", color: "#0ea5e9", mouth: 9, brow: 0, eye: 5.5 },
  { label: "Love it", color: "#10b981", mouth: 17, brow: 0, eye: 3 },
];

const LOW_REASONS = [
  "Hard to follow",
  "Missing an example",
  "Out of date",
  "Code didn't work",
];
const HIGH_REASONS = ["Clear steps", "Good examples", "Found it fast"];

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const EASE_SIZE = [0.4, 0, 0.2, 1] as const;
const FACE = { type: "spring", stiffness: 400, damping: 30 } as const;
const SLIDE = { type: "spring", stiffness: 500, damping: 38 } as const;
/**
 * Both disclosures below grow and shrink the card by ~212px. Animating the
 * height, rather than letting the block mount at full size, keeps the footer
 * and everything under the card from jumping in one frame; `MotionConfig
 * reducedMotion="user"` still collapses it to an instant change for readers who
 * ask for that. The fade is kept shorter than the height so the text is not
 * still arriving once the box has stopped moving.
 */
const DISCLOSURE = {
  initial: { height: 0, opacity: 0 },
  animate: { height: "auto", opacity: 1 },
  exit: { height: 0, opacity: 0 },
  transition: {
    // A decelerating curve rather than the expo `EASE_OUT` used elsewhere: this
    // one moves the page under the reader, so it should start gently instead of
    // taking most of the distance in the first few frames.
    height: { duration: 0.38, ease: EASE_SIZE },
    opacity: { duration: 0.18, ease: EASE_OUT },
  },
} as const;
const MIDDLE = 2;

export default function HelpfulRating({
  question = "Was this page helpful?",
  onSubmit,
  className,
}: HelpfulRatingProps) {
  const uid = useId();
  const [rating, setRating] = useState<number | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const [reasons, setReasons] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  const shown = preview ?? rating ?? MIDDLE;
  // Once sent, the face smiles a thank-you in the color of the answer.
  const level = sent
    ? { ...LEVELS[4], color: LEVELS[shown].color }
    : LEVELS[shown];
  const low = rating !== null && rating < MIDDLE;
  const choices = low ? LOW_REASONS : HIGH_REASONS;

  const pick = (index: number) => {
    if (rating !== null && index < MIDDLE !== rating < MIDDLE) {
      setReasons([]);
    }
    setRating(index);
  };

  // Arrow keys move between answers like a radio group.
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[
      event.key
    ];
    if (step) {
      event.preventDefault();
      const next = (i + step + LEVELS.length) % LEVELS.length;
      buttons.current[next]?.focus();
      pick(next);
    }
  };

  const toggle = (reason: string) =>
    setReasons((all) =>
      all.includes(reason) ? all.filter((r) => r !== reason) : [...all, reason]
    );

  const reset = () => {
    setRating(null);
    setPreview(null);
    setReasons([]);
    setNote("");
    setSent(false);
  };

  const focusable = rating ?? MIDDLE;

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={cn(
          "w-full max-w-sm overflow-hidden rounded-2xl border border-border bg-white p-5 text-ink shadow-soft dark:bg-card dark:text-foreground",
          className
        )}
      >
        <div className="flex flex-col items-center text-center">
          <Face level={level} look={shown - MIDDLE} sent={sent} />
          <div className="relative mt-3 min-h-6 w-full">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.p
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                className="px-1 text-[15px] font-semibold leading-5 tracking-tight sm:text-base sm:leading-6"
                exit={{ opacity: 0, y: -6, filter: "blur(2px)" }}
                initial={{ opacity: 0, y: 6, filter: "blur(2px)" }}
                key={sent ? "sent" : "ask"}
                transition={{ duration: 0.22, ease: EASE_OUT }}
              >
                {sent ? "Thanks, that helps" : question}
              </motion.p>
            </AnimatePresence>
          </div>
          <div className="relative mt-0.5 min-h-5 w-full text-[13px] text-muted-foreground">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.p
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                initial={{ opacity: 0, y: 4 }}
                key={sent ? "sent" : level.label}
                transition={{ duration: 0.15, ease: EASE_OUT }}
              >
                {sent ? "We read every note." : level.label}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {!sent && (
            <motion.div
              animate={DISCLOSURE.animate}
              className="min-w-0 overflow-hidden"
              exit={DISCLOSURE.exit}
              initial={false}
              transition={DISCLOSURE.transition}
            >
              <div
                aria-label={question}
                className="mt-4 grid min-w-0 grid-cols-5 gap-1.5"
                onPointerLeave={() => setPreview(null)}
                role="radiogroup"
              >
                {LEVELS.map((l, i) => {
                  const selected = rating === i;
                  return (
                    // biome-ignore lint/a11y/useSemanticElements: face buttons acting as a radio group, with arrow keys handled here
                    <button
                      aria-checked={selected}
                      aria-label={l.label}
                      className={cn(
                        "relative flex h-10 min-w-0 w-full items-center justify-center rounded-xl bg-surface-soft outline-hidden transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-primary/50",
                        selected
                          ? "text-white"
                          : "text-muted-foreground hover:bg-primary/10 hover:text-ink active:bg-primary/15"
                      )}
                      key={l.label}
                      onBlur={() => setPreview(null)}
                      onClick={() => pick(i)}
                      onFocus={() => setPreview(i)}
                      onKeyDown={(event) => onKeyDown(event, i)}
                      onPointerEnter={(event) => {
                        if (event.pointerType === "mouse") {
                          setPreview(i);
                        }
                      }}
                      ref={(el) => {
                        buttons.current[i] = el;
                      }}
                      role="radio"
                      tabIndex={i === focusable ? 0 : -1}
                      type="button"
                    >
                      {/* One pill slides to the answer and takes its color. */}
                      {selected && (
                        <motion.span
                          aria-hidden="true"
                          className="absolute inset-0 rounded-xl"
                          layoutId={`${uid}-picked`}
                          style={{
                            backgroundColor: l.color,
                            transition: "background-color 200ms ease-out",
                          }}
                          transition={SLIDE}
                        />
                      )}
                      <MiniFace bend={l.mouth} />
                    </button>
                  );
                })}
              </div>

              <AnimatePresence initial={false}>
                {rating !== null && (
                  <motion.div
                    animate={DISCLOSURE.animate}
                    className="min-w-0 overflow-hidden"
                    exit={DISCLOSURE.exit}
                    initial={DISCLOSURE.initial}
                    transition={DISCLOSURE.transition}
                  >
                    <div className="relative h-9">
                      <AnimatePresence initial={false} mode="popLayout">
                        <motion.p
                          animate={{ opacity: 1, y: 0 }}
                          className="pt-4 text-[13px] text-muted-foreground"
                          exit={{ opacity: 0, y: -4 }}
                          initial={{ opacity: 0, y: 4 }}
                          key={low ? "low" : "high"}
                          transition={{ duration: 0.18, ease: EASE_OUT }}
                        >
                          {low ? "What went wrong?" : "What helped most?"}
                        </motion.p>
                      </AnimatePresence>
                    </div>
                    <motion.div
                      animate="shown"
                      className="mt-2 flex min-w-0 flex-wrap content-start gap-1.5"
                      initial="hidden"
                      key={low ? "low" : "high"}
                      transition={{ staggerChildren: 0.035 }}
                    >
                      {choices.map((reason) => (
                        <Chip
                          key={reason}
                          on={reasons.includes(reason)}
                          onClick={() => toggle(reason)}
                          reason={reason}
                        />
                      ))}
                    </motion.div>
                    <textarea
                      aria-label="Anything else?"
                      className="mt-1 block h-20 min-w-0 w-full max-w-full resize-none rounded-xl bg-surface-soft px-3 py-2 text-[16px] text-ink outline-hidden placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary/50 sm:text-[14px]"
                      onChange={(event) => setNote(event.target.value)}
                      placeholder="Anything else? (optional)"
                      value={note}
                    />
                    <button
                      className="mt-3 h-10 w-full rounded-xl bg-primary font-medium text-[14px] text-white outline-hidden transition-colors duration-150 hover:bg-deep-blue focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-white active:bg-deep-blue"
                      onClick={() => {
                        setPreview(null);
                        setSent(true);
                        onSubmit?.({ rating: rating + 1, reasons, note });
                      }}
                      type="button"
                    >
                      Send feedback
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {sent && (
            <motion.button
              animate={{ opacity: 1 }}
              className="mx-auto mt-3 block text-[12.5px] text-muted-foreground underline-offset-4 outline-hidden hover:text-ink hover:underline focus-visible:underline"
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              initial={{ opacity: 0 }}
              onClick={reset}
              transition={{ duration: 0.2, delay: 0.3 }}
              type="button"
            >
              Change my answer
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

const CHIP = {
  hidden: { opacity: 0, y: 4, filter: "blur(2px)" },
  shown: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: 0.22, ease: EASE_OUT },
  },
};

function Chip({
  reason,
  on,
  onClick,
}: {
  reason: string;
  on: boolean;
  onClick: () => void;
}) {
  return (
    <motion.button
      aria-pressed={on}
      className={cn(
        "flex h-8 max-w-full shrink-0 items-center gap-1 rounded-full border px-3 text-[12.5px] outline-hidden transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-primary/50",
        on
          ? "border-primary bg-primary text-white"
          : "border-border text-body hover:border-primary/50 hover:text-ink"
      )}
      layout
      onClick={onClick}
      style={{ borderRadius: 999 }}
      transition={{ layout: { type: "spring", stiffness: 500, damping: 40 } }}
      type="button"
      variants={CHIP}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {on && (
          <motion.span
            animate={{ opacity: 1, scale: 1 }}
            className="-ml-0.5 flex"
            exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.1 } }}
            initial={{ opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
          >
            <Check aria-hidden="true" className="size-3.5" />
          </motion.span>
        )}
      </AnimatePresence>
      <motion.span layout="position">{reason}</motion.span>
    </motion.button>
  );
}

const mouthPath = (bend: number) => `M33 64 Q50 ${64 + bend} 67 64`;
const browPath = (side: -1 | 1, tilt: number) => {
  const outer = side === -1 ? 26 : 74;
  const inner = side === -1 ? 42 : 58;
  return `M${outer} ${30 + tilt * 0.4} L${inner} ${30 - tilt}`;
};

/**
 * One face that bends its mouth, brows and eyes toward the answer, and
 * glances and leans toward the one under the pointer.
 */
function Face({
  level,
  look,
  sent,
}: {
  level: Level;
  look: number;
  sent: boolean;
}) {
  return (
    <motion.div
      animate={sent ? { y: [0, -8, 0] } : { y: 0 }}
      className="size-20"
      transition={
        sent ? { duration: 0.45, times: [0, 0.4, 1], ease: EASE_OUT } : FACE
      }
    >
      <motion.svg
        animate={{ rotate: look * 3 }}
        aria-hidden="true"
        className="size-20"
        initial={false}
        transition={FACE}
        viewBox="0 0 100 100"
      >
        <circle
          cx={50}
          cy={50}
          r={47}
          style={{ fill: level.color, transition: "fill 200ms ease-out" }}
        />
        <motion.g animate={{ x: look * 2.5 }} initial={false} transition={FACE}>
          {([-1, 1] as const).map((side) => (
            <motion.path
              animate={{
                d: browPath(side, level.brow),
                opacity: level.brow ? 1 : 0,
              }}
              fill="none"
              initial={false}
              key={`brow${side}`}
              stroke="white"
              strokeLinecap="round"
              strokeWidth={4}
              transition={FACE}
            />
          ))}
          {[36, 64].map((cx) => (
            <motion.ellipse
              animate={{ ry: level.eye }}
              cx={cx}
              cy={44}
              fill="white"
              initial={false}
              key={cx}
              rx={5}
              transition={FACE}
            />
          ))}
          <motion.path
            animate={{ d: mouthPath(level.mouth) }}
            fill="none"
            initial={false}
            stroke="white"
            strokeLinecap="round"
            strokeWidth={5}
            transition={FACE}
          />
        </motion.g>
      </motion.svg>
    </motion.div>
  );
}

function MiniFace({ bend }: { bend: number }) {
  return (
    <svg
      aria-hidden="true"
      className="relative size-6"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle cx={8.5} cy={9} fill="currentColor" r={1.8} />
      <circle cx={15.5} cy={9} fill="currentColor" r={1.8} />
      <path
        d={`M7 15 Q12 ${15 + bend * 0.35} 17 15`}
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth={2.4}
      />
    </svg>
  );
}

